"""SHAP-Based Explainability Engine for FPO AI.

Implements:
1. Global feature importance attribution across holdout evaluation dataset.
2. Local waterfall attribution per individual farm prediction.
3. Natural language generator converting SHAP values into actionable farmer-friendly
   explanations translated into English, Tamil, and Hindi.
4. Robust explainer caching and loader for offline serving.
"""

from typing import Dict, Any, List, Tuple, Optional
import json
import sys
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
import shap

backend_dir = Path(__file__).resolve().parent.parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.ml.preprocessor import prepare_experiment_data

REPO_ROOT = Path(__file__).resolve().parents[3]
RESEARCH_SHAP_DIR = REPO_ROOT / "research_outputs" / "shap"
MODELS_LATEST_DIR = REPO_ROOT / "models" / "latest"


class FarmShapExplainer:
    """Production SHAP Explainer supporting global and local explanations."""

    def __init__(self, model: Any, preprocessor: Any, background_X: np.ndarray, feature_names: List[str]):
        self.model = model
        self.preprocessor = preprocessor
        self.background_X = background_X
        self.feature_names = feature_names

        # Use LinearExplainer for linear/ridge or TreeExplainer for trees
        if hasattr(model, "coef_"):
            self.explainer = shap.LinearExplainer(model, background_X)
            self.expected_value = float(self.explainer.expected_value)
        else:
            self.explainer = shap.TreeExplainer(model, background_X)
            self.expected_value = float(
                self.explainer.expected_value[0]
                if isinstance(self.explainer.expected_value, (list, np.ndarray))
                else self.explainer.expected_value
            )

    def explain_global(self, X_eval: np.ndarray) -> pd.DataFrame:
        """Computes mean absolute SHAP feature importance across evaluation set."""
        shap_values = self.explainer.shap_values(X_eval)
        if isinstance(shap_values, list):
            shap_values = shap_values[0]

        mean_abs_shap = np.mean(np.abs(shap_values), axis=0)
        df_imp = pd.DataFrame({
            "feature": self.feature_names[:len(mean_abs_shap)],
            "mean_abs_shap_t_per_ha": mean_abs_shap,
        }).sort_values("mean_abs_shap_t_per_ha", ascending=False).reset_index(drop=True)

        return df_imp

    def explain_local(self, input_df: pd.DataFrame) -> Dict[str, Any]:
        """Calculates exact feature attributions for a single farm prediction."""
        X_trans = self.preprocessor.transform(input_df)
        shap_vals = self.explainer.shap_values(X_trans)
        if isinstance(shap_vals, list):
            shap_vals = shap_vals[0]
        sample_shap = shap_vals[0]

        # Map encoded feature values back to readable features
        feature_contributions = []
        for name, val in zip(self.feature_names, sample_shap):
            feature_contributions.append({
                "feature": name,
                "shap_impact_t_per_ha": round(float(val), 4),
                "is_positive": bool(val >= 0),
            })

        # Sort by absolute magnitude
        feature_contributions.sort(key=lambda x: abs(x["shap_impact_t_per_ha"]), reverse=True)

        top_positive = [f for f in feature_contributions if f["shap_impact_t_per_ha"] > 0][:3]
        top_negative = [f for f in feature_contributions if f["shap_impact_t_per_ha"] < 0][:3]

        predicted_yield = float(self.model.predict(X_trans)[0])

        # Generate translated natural language explanations
        farmer_texts = self._generate_farmer_narrative(
            input_df.iloc[0], predicted_yield, top_positive, top_negative
        )

        return {
            "predicted_yield_t_per_ha": round(predicted_yield, 3),
            "base_expected_yield_t_per_ha": round(self.expected_value, 3),
            "top_positive_features": top_positive,
            "top_negative_features": top_negative,
            "all_attributions": feature_contributions,
            "explanations": farmer_texts,
        }

    def _generate_farmer_narrative(
        self,
        row: pd.Series,
        yield_pred: float,
        top_pos: List[Dict[str, Any]],
        top_neg: List[Dict[str, Any]],
    ) -> Dict[str, str]:
        """Translates SHAP attributions into clear, farmer-accessible natural language."""
        crop = row.get("crop", "Produce")
        district = row.get("district", "your district")

        pos_reasons_en = ", ".join([f"{f['feature'].replace('num__', '').replace('cat__', '')} (+{f['shap_impact_t_per_ha']} t/ha)" for f in top_pos]) if top_pos else "baseline conditions"
        neg_reasons_en = ", ".join([f"{f['feature'].replace('num__', '').replace('cat__', '')} ({f['shap_impact_t_per_ha']} t/ha)" for f in top_neg]) if top_neg else "none"

        # English
        narrative_en = (
            f"Your predicted {crop} yield is {yield_pred:.2f} tonnes/ha (district baseline: {self.expected_value:.2f} t/ha). "
            f"Key factors boosting yield: {pos_reasons_en}. "
            f"Limiting factors to watch: {neg_reasons_en}. "
            f"Action: Maintain balanced irrigation and monitor soil nutrient replenishment before flowering."
        )

        # Tamil
        narrative_ta = (
            f"உங்கள் {crop} பயிரின் கணிக்கப்பட்ட விளைச்சல் {yield_pred:.2f} டன்கள்/ஹெக்டேர் (மாவட்ட அடிப்படை: {self.expected_value:.2f} டன்கள்/ஹெக்டேர்). "
            f"விளைச்சலை அதிகரிக்கும் காரணிகள்: {pos_reasons_en}. "
            f"கவனிக்க வேண்டிய காரணிகள்: {neg_reasons_en}. "
            f"பரிந்துரை: பூக்கும் பருவத்திற்கு முன் சரியான பாசனத்தை பராமரித்து ஊட்டச்சத்துக்களை வழங்குங்கள்."
        )

        # Hindi
        narrative_hi = (
            f"आपकी {crop} फ़सल की अनुमानित उपज {yield_pred:.2f} टन/हेक्टेयर है (ज़िला आधार: {self.expected_value:.2f} टन/हेक्टेयर). "
            f"उपज बढ़ाने वाले मुख्य कारक: {pos_reasons_en}. "
            f"ध्यान देने योग्य सीमित कारक: {neg_reasons_en}. "
            f"सुझाव: फूलों के आने से पहले संतुलित सिंचाई बनाए रखें और मिट्टी की उर्वरता का ध्यान रखें."
        )

        return {
            "en": narrative_en,
            "ta": narrative_ta,
            "hi": narrative_hi,
        }


_cached_explainer: Optional[FarmShapExplainer] = None


def load_production_explainer() -> FarmShapExplainer:
    """Loads production model and initializes or returns cached SHAP explainer."""
    global _cached_explainer
    if _cached_explainer is not None:
        return _cached_explainer

    latest_payload = joblib.load(MODELS_LATEST_DIR / "model.pkl")
    model = latest_payload["model"]
    preprocessor = latest_payload["preprocessor"]

    bg_path = MODELS_LATEST_DIR / "background_X.npy"
    if bg_path.exists():
        background_X = np.load(bg_path)
    else:
        data = prepare_experiment_data(feature_group_key="D")
        X_train = data["X_train"]
        np.random.seed(42)
        idx = np.random.choice(X_train.shape[0], min(200, X_train.shape[0]), replace=False)
        background_X = X_train[idx]
        np.save(bg_path, background_X)

    feature_names = preprocessor.feature_names_out or [f"feat_{i}" for i in range(background_X.shape[1])]

    _cached_explainer = FarmShapExplainer(
        model=model,
        preprocessor=preprocessor,
        background_X=background_X,
        feature_names=feature_names,
    )
    return _cached_explainer


def build_and_export_shap_engine() -> FarmShapExplainer:
    """Builds the SHAP engine on production model and exports global importance reports."""
    RESEARCH_SHAP_DIR.mkdir(parents=True, exist_ok=True)
    MODELS_LATEST_DIR.mkdir(parents=True, exist_ok=True)

    explainer = load_production_explainer()

    data = prepare_experiment_data(feature_group_key="D")
    X_test = data["X_test"]

    # 1. Compute and save Global Feature Importance
    df_global_imp = explainer.explain_global(X_test)
    df_global_imp.to_csv(RESEARCH_SHAP_DIR / "global_importance.csv", index=False)

    with open(RESEARCH_SHAP_DIR / "global_feature_importance.json", "w", encoding="utf-8") as f:
        json.dump(df_global_imp.to_dict(orient="records"), f, indent=2)

    return explainer


if __name__ == "__main__":
    eng = build_and_export_shap_engine()
    print("SHAP Explainer Engine Built and Exported Successfully!")

    sample_farm = pd.DataFrame([{
        "state": "Tamil Nadu",
        "district": "Thanjavur",
        "crop": "Paddy (Rice)",
        "season": "Kuruvai",
        "cultivated_area_ha": 3.0,
        "rainfall_mm": 980.0,
        "temp_max_c": 33.5,
        "temp_min_c": 23.2,
        "humidity_pct": 76.0,
        "soil_ph": 6.8,
        "soil_nitrogen": 240.0,
        "soil_phosphorus": 18.0,
        "soil_potassium": 280.0,
        "soil_oc_pct": 0.65,
        "hist_yield_lag_mean": 4.65,
        "hist_yield_lag_std": 0.50,
    }])

    local_exp = eng.explain_local(sample_farm)
    print("\nLocal Explanation for Thanjavur Paddy:")
    print(f"Predicted Yield: {local_exp['predicted_yield_t_per_ha']} t/ha")
    print(f"Expected Base Value: {local_exp['base_expected_yield_t_per_ha']} t/ha")
    print("\nFarmer Explanation (EN):", local_exp["explanations"]["en"])
    print("\nFarmer Explanation (TA):", local_exp["explanations"]["ta"].encode("ascii", "backslashreplace").decode("ascii"))
    print("\nFarmer Explanation (HI):", local_exp["explanations"]["hi"].encode("ascii", "backslashreplace").decode("ascii"))
