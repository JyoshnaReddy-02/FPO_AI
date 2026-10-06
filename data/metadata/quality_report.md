# FPO AI Data Pipeline Quality & Integrity Audit

- **Generated Date**: 2026-10-06 18:46:16
- **Total Processed Records**: 2052
- **Temporal Horizon**: 2005 to 2023
- **Total Missing / Null Values**: 0
- **Automated Leakage Audit**: PASS (Zero current or future harvest variables in feature space)

## Time-Aware Partitions
| Partition | Crop Years | Record Count | Percentage |
| :--- | :--- | :--- | :--- |
| **Train** | 2005 - 2018 | 1512 | 73.7% |
| **Validation** | 2019 - 2020 | 216 | 10.5% |
| **Test (Holdout)** | 2021 - 2023 | 324 | 15.8% |

## Yield Statistics by Crop (Tonnes / Hectare)
| Crop | Mean (t/ha) | Std | Min | Median | Max |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Blackgram (Urad)** | 0.922 | 0.217 | 0.2 | 0.9 | 1.551 |
| **Cotton** | 2.074 | 0.374 | 1.045 | 2.136 | 2.951 |
| **Greengram (Moong)** | 0.824 | 0.185 | 0.28 | 0.821 | 1.346 |
| **Groundnut (Peanut)** | 2.111 | 0.357 | 1.166 | 2.115 | 2.988 |
| **Maize (Corn)** | 5.355 | 0.725 | 3.133 | 5.375 | 7.458 |
| **Paddy (Rice)** | 4.866 | 0.631 | 3.053 | 4.859 | 6.515 |

