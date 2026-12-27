import React from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, Database, Cpu, BookOpen, ExternalLink, Heart } from 'lucide-react';

export const Footer = () => {
  const { t } = useTranslation();

  return (
    <footer className="bg-slate-900 text-slate-400 text-xs border-t border-slate-800 mt-auto pt-10 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-8 border-b border-slate-800">
          
          {/* Brand & Mission */}
          <div className="md:col-span-1 space-y-3">
            <div className="flex items-center space-x-2 text-white font-bold text-base">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
              <span>FPO AI Platform</span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              Empowering Indian Farmer Producer Organizations with transparent, research-grade Explainable AI for yield forecasting and collective agricultural commerce.
            </p>
            <div className="text-[11px] text-emerald-400 font-semibold flex items-center space-x-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Research Integrity & Open Provenance</span>
            </div>
          </div>

          {/* Research & Data Provenance */}
          <div className="space-y-2">
            <h4 className="text-white font-semibold text-sm flex items-center space-x-1.5">
              <Database className="w-4 h-4 text-emerald-400" />
              <span>Data Provenance</span>
            </h4>
            <ul className="space-y-1.5 text-slate-400 text-[11px]">
              <li>• Public-schema-aligned synthetic pilot dataset</li>
              <li>• Crop Schema: India OGD / data.gov.in</li>
              <li>• Weather Schema: IMD Gridded Rainfall</li>
              <li>• Soil Schema: Soil Health Card (DAC&amp;FW)</li>
              <li>• Demand Benchmark: NSSO / HCES 2023–24</li>
            </ul>
          </div>

          {/* XAI Methodology */}
          <div className="space-y-2">
            <h4 className="text-white font-semibold text-sm flex items-center space-x-1.5">
              <Cpu className="w-4 h-4 text-emerald-400" />
              <span>Explainable AI Stack</span>
            </h4>
            <ul className="space-y-1.5 text-slate-400 text-[11px]">
              <li>• SHAP LinearExplainer (served Ridge model)</li>
              <li>• Per-Crop Split-Conformal 90% Intervals</li>
              <li>• Unit Conversion: Production / Area → Tonnes/Ha</li>
              <li>• Chronological Train / Val / Test Splits</li>
              <li>• Leakage Sensitivity Audit (incl. vs excl. 2005)</li>
            </ul>
          </div>

          {/* Legal & Transparent Disclaimers */}
          <div className="space-y-2">
            <h4 className="text-white font-semibold text-sm flex items-center space-x-1.5">
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span>Transparent Disclaimers</span>
            </h4>
            <div className="p-2.5 rounded bg-slate-800/60 border border-slate-700/60 text-[11px] text-slate-300 leading-normal">
              <strong>Mandatory Notice:</strong> Demand uses rule-based benchmarks labeled <em>&quot;Estimated Demand&quot;</em>, and surplus/shortage alerts use ±15% threshold rules. Crop price prediction is not yet implemented. Bundled datasets are synthetic pilot data for planning &amp; research demonstration, not financial guarantees.
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-slate-500 text-[11px] gap-3">
          <div>
            © 2026 FPO AI. Built with precision for sustainable agriculture. All rights reserved.
          </div>
          <div className="flex items-center space-x-4">
            <span className="hover:text-emerald-400 cursor-pointer">Privacy Framework</span>
            <span className="hover:text-emerald-400 cursor-pointer">Data Governance</span>
            <span className="hover:text-emerald-400 cursor-pointer">Research Reproducibility</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
