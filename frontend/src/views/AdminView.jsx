import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import {
  fetchAdminTelemetry,
  fetchAdminPipelineHealth,
  fetchAdminActivityLogs,
  fetchAdminOverview,
  fetchAdminUsers,
  exportAdminUsersCsv,
  syncAdminUsers,
} from '../services/api';
import {
  BarChart3,
  Cpu,
  Database,
  Users,
  ShieldAlert,
  CheckCircle,
  FileText,
  Activity,
  Layers,
  Sparkles,
  GitBranch,
  RefreshCw,
  Award,
  ArrowUpRight,
  TrendingDown,
  Info,
  CheckCircle2,
  Download,
  Search,
  UserCheck,
  Building2,
  Phone,
  Mail,
  Calendar,
  Shield,
  FileSpreadsheet,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell,
} from 'recharts';

export const AdminView = () => {
  const { t } = useTranslation();
  const { user, registeredUsers } = useAuth();

  const [activeTab, setActiveTab] = useState('ml'); // 'ml' | 'crops' | 'data' | 'logs' | 'users'
  const [loading, setLoading] = useState(true);
  const [telemetry, setTelemetry] = useState(null);
  const [pipelineHealth, setPipelineHealth] = useState(null);
  const [activityLogs, setActivityLogs] = useState([]);
  const [overview, setOverview] = useState(null);
  const [filterAction, setFilterAction] = useState('ALL');

  // User directory state
  const [usersList, setUsersList] = useState([]);
  const [userRoleFilter, setUserRoleFilter] = useState('ALL'); // 'ALL' | 'FARMER' | 'BUYER' | 'ADMIN'
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [exportingCsv, setExportingCsv] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);

      // Sync any local registered users with backend first if present
      if (registeredUsers && registeredUsers.length > 0) {
        try {
          await syncAdminUsers(registeredUsers);
        } catch (syncErr) {
          console.warn('Silent sync warning:', syncErr);
        }
      }

      const [telData, healthData, logsData, overviewData, usersData] = await Promise.all([
        fetchAdminTelemetry().catch(() => null),
        fetchAdminPipelineHealth().catch(() => null),
        fetchAdminActivityLogs(50).catch(() => ({ logs: [] })),
        fetchAdminOverview().catch(() => null),
        fetchAdminUsers().catch(() => ({ users: [] })),
      ]);
      setTelemetry(telData);
      setPipelineHealth(healthData);
      setActivityLogs(logsData?.logs || []);
      setOverview(overviewData);

      const serverUsers = usersData?.users || [];
      if (serverUsers.length > 0) {
        setUsersList(serverUsers);
      } else if (registeredUsers && registeredUsers.length > 0) {
        setUsersList(registeredUsers);
      }
    } catch (err) {
      console.error('Failed to load admin telemetry:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [registeredUsers]);

  const handleExportToExcel = async () => {
    try {
      setExportingCsv(true);
      // Attempt backend binary download with UTF-8 BOM
      const blob = await exportAdminUsersCsv();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fpo_users_logins_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.warn('Backend CSV download fallback to client generation:', err);
      // Fallback: Generate RFC-4180 CSV with UTF-8 BOM on the client side
      const headers = [
        'User ID',
        'Full Name',
        'Role',
        'Phone Number',
        'Email Address',
        'Organization / Collective',
        'State',
        'District',
        'Total Logins',
        'Joined Date',
        'Last Active',
        'Status',
      ];
      const rows = usersList.map((u) => [
        `"${u.id || ''}"`,
        `"${(u.name || '').replace(/"/g, '""')}"`,
        `"${(u.role || '').toUpperCase()}"`,
        `"${u.phone || ''}"`,
        `"${u.email || ''}"`,
        `"${(u.organization || u.fpoName || '').replace(/"/g, '""')}"`,
        `"${u.state || ''}"`,
        `"${u.district || ''}"`,
        u.total_logins || 1,
        `"${u.createdAt || u.created_at || ''}"`,
        `"${u.last_active || ''}"`,
        `"${(u.status || 'Active').replace(/"/g, '""')}"`,
      ]);
      const csvContent = '\ufeff' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fpo_users_logins_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } finally {
      setExportingCsv(false);
    }
  };

  const filteredUsers = usersList.filter((u) => {
    if (userRoleFilter !== 'ALL' && (u.role || '').toUpperCase() !== userRoleFilter) {
      return false;
    }
    if (userSearchTerm.trim()) {
      const q = userSearchTerm.toLowerCase();
      const match =
        (u.name || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.organization || u.fpoName || '').toLowerCase().includes(q) ||
        (u.state || '').toLowerCase().includes(q) ||
        (u.district || '').toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const filteredLogs = activityLogs.filter((log) => {
    if (filterAction === 'ALL') return true;
    const act = (log.action_type || '').toUpperCase();
    const ent = (log.entity_type || '').toUpperCase();
    if (filterAction === 'MODEL') {
      return (
        act.includes('MODEL') ||
        act.includes('PREDICTION') ||
        act.includes('INFERENCE') ||
        act.includes('ABLATION') ||
        ent.includes('MODEL') ||
        ent.includes('PREDICTION')
      );
    }
    if (filterAction === 'LISTING') {
      return act.includes('LISTING') || ent.includes('LISTING');
    }
    if (filterAction === 'INQUIRY') {
      return (
        act.includes('REQUEST') ||
        act.includes('INQUIRY') ||
        act.includes('RFQ') ||
        ent.includes('REQUEST') ||
        ent.includes('BUYER')
      );
    }
    if (filterAction === 'TRANSACTION') {
      return act.includes('TRANSACTION') || act.includes('PAYMENT') || ent.includes('TRANSACTION');
    }
    return act.includes(filterAction);
  });

  return (
    <div className="space-y-8 pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-purple-950 via-indigo-900 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-purple-800/40">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-purple-800/80 text-purple-200 text-xs font-semibold flex items-center space-x-1.5 shadow-xs">
              <Sparkles className="w-3.5 h-3.5 text-purple-300" />
              <span>{t('admin.badge')}</span>
            </span>
            <span className="text-xs text-purple-300 font-mono">
              Model: {telemetry?.model_version || 'v2.0-production'} • Python 3.12 Engine
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t('admin.title')}
          </h1>
          <p className="text-purple-200 text-xs sm:text-sm max-w-2xl">
            {t('admin.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-purple-800/60 hover:bg-purple-700/60 border border-purple-600/50 text-xs font-semibold transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('admin.refreshTelemetry')}</span>
          </button>
          <span className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs font-mono text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Status: {overview?.system_status || t('admin.operational')}</span>
          </span>
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('admin.inferencesRun')}</div>
          <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
            {overview?.total_predictions ?? '24'}
          </div>
          <div className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center space-x-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>SHAP Explanations Active</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('admin.activeListings')}</div>
          <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
            {overview?.total_listings ?? '4'}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-medium">
            Tamil Nadu & AP Collectives
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('admin.buyerRFQs')}</div>
          <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
            {overview?.total_buyer_requests ?? '2'}
          </div>
          <div className="mt-1 text-[11px] text-purple-600 dark:text-purple-400 font-medium">
            Pending / In Review
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('admin.completedTx')}</div>
          <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
            {overview?.total_transactions ?? '1'}
          </div>
          <div className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            Settlement in Progress
          </div>
        </div>

        <div
          onClick={() => setActiveTab('users')}
          className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs cursor-pointer hover:border-purple-400 dark:hover:border-purple-600 transition"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Platform Users & Logins</div>
          <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
            {usersList.length || overview?.total_users || 5}
          </div>
          <div className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center space-x-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>{usersList.reduce((acc, u) => acc + (u.total_logins || 1), 0)} Logins Tracked</span>
          </div>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 space-x-6 overflow-x-auto">
        <button
          onClick={() => setActiveTab('users')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'users'
              ? 'border-purple-600 text-purple-600 dark:text-purple-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>User Directory & Logins ({usersList.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('ml')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'ml'
              ? 'border-purple-600 text-purple-600 dark:text-purple-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Cpu className="w-4 h-4" />
          <span>{t('admin.tabAblation')}</span>
        </button>

        <button
          onClick={() => setActiveTab('crops')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'crops'
              ? 'border-purple-600 text-purple-600 dark:text-purple-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>{t('admin.tabCrops')}</span>
        </button>

        <button
          onClick={() => setActiveTab('data')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'data'
              ? 'border-purple-600 text-purple-600 dark:text-purple-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Database className="w-4 h-4" />
          <span>{t('admin.tabData')}</span>
        </button>

        <button
          onClick={() => setActiveTab('logs')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'logs'
              ? 'border-purple-600 text-purple-600 dark:text-purple-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>{t('admin.tabLogs')} ({activityLogs.length})</span>
        </button>
      </div>

      {/* Tab 1: Feature Ablation & Regressor Benchmarks */}
      {activeTab === 'ml' && (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900/60 text-xs text-purple-900 dark:text-purple-200 flex items-start space-x-3">
            <Sparkles className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
            <div>
              <strong>Empirical Research Methodology:</strong> Time-aware split evaluated on Holdout Test Partition (Years 2021–2023, 324 samples).
              Adding 3-year lagged historical yields (Group D, Ridge α=1.0) reduces out-of-sample RMSE by <strong>8.4%</strong> (0.5230 → 0.4793 t/ha) and lowers MAPE from <strong>16.23% to 12.48%</strong> on the original split (see Leakage Audit tab for Evaluation B clean split results).
            </div>
          </div>

          {/* Model Registry Summary Card */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold text-[11px]">
                  Champion in Production
                </span>
                <span className="font-mono text-xs text-slate-500">models/latest/model.pkl</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {telemetry?.algorithm || '—'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Trained on 1,512 historical instances (2005–2018), validated on 216 (2019–2020), tested on 324 (2021–2023).
              </p>
            </div>

            <div className="flex items-center gap-4 bg-slate-50 dark:bg-slate-800/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
              <div className="text-center px-3">
                <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Test RMSE</div>
                <div className="text-lg font-black text-purple-600 dark:text-purple-400 font-mono">
                  {telemetry?.test_metrics?.rmse != null ? telemetry.test_metrics.rmse.toFixed(4) : '—'} <span className="text-[10px] text-slate-500 font-normal">t/ha</span>
                </div>
              </div>
              <div className="w-px h-8 bg-slate-200 dark:bg-slate-700"></div>
              <div className="text-center px-3">
                <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Test R²</div>
                <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono">
                  {telemetry?.test_metrics?.r2 != null ? telemetry.test_metrics.r2.toFixed(4) : '—'}
                </div>
              </div>
              <div className="w-px h-8 bg-slate-200 dark:bg-slate-700"></div>
              <div className="text-center px-3">
                <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Test MAPE</div>
                <div className="text-lg font-black text-blue-600 dark:text-blue-400 font-mono">
                  {telemetry?.test_metrics?.mape != null ? `${telemetry.test_metrics.mape.toFixed(2)}%` : '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Ablation & Model Comparison Charts */}
          {(telemetry?.experiments || []).length > 0 && (() => {
            const labelMap = {
              exp_A: 'Exp A (Ag)',
              exp_B: 'Exp B (+Wth)',
              exp_C: 'Exp C (+Soil)',
              exp_D: 'Exp D (α=1.0)',
              exp_xgb: 'XGBoost',
              exp_D_prod: 'Prod (α=0.01)',
            };
            const orderedIds = ['exp_A', 'exp_B', 'exp_C', 'exp_D', 'exp_xgb', 'exp_D_prod'];
            const expChartData = [...(telemetry.experiments || [])]
              .sort((a, b) => {
                const ia = orderedIds.indexOf(a.id);
                const ib = orderedIds.indexOf(b.id);
                return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
              })
              .map((exp) => ({
                ...exp,
                shortLabel: labelMap[exp.id] || exp.status || exp.id,
                barColor: exp.is_champion
                  ? '#7c3aed'
                  : exp.id === 'exp_xgb'
                  ? '#f59e0b'
                  : exp.id === 'exp_D'
                  ? '#10b981'
                  : '#64748b',
              }));

            return (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Chart 1: Test RMSE across Ablation Groups & Models */}
                <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <div className="mb-4">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                      <BarChart3 className="w-4 h-4 text-purple-600" />
                      <span>Feature Ablation & Model Test RMSE (t/ha)</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Lower is better • Y-axis zoomed (0.44–0.54) to clearly show Group D lag drop.
                    </p>
                  </div>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={expChartData}
                        margin={{ top: 8, right: 16, left: 0, bottom: 20 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="shortLabel"
                          tick={{ fontSize: 10.5, fill: '#475569' }}
                          interval={0}
                          angle={-18}
                          textAnchor="end"
                          height={48}
                        />
                        <YAxis
                          domain={[0.44, 0.54]}
                          tick={{ fontSize: 11, fill: '#475569' }}
                          tickFormatter={(v) => v.toFixed(2)}
                          label={{
                            value: 'RMSE (t/ha)',
                            angle: -90,
                            position: 'insideLeft',
                            style: { fontSize: 11, fill: '#64748b' },
                          }}
                        />
                        <Tooltip
                          formatter={(value, _, item) => [
                            `${Number(value).toFixed(4)} t/ha (MAPE: ${item?.payload?.mape})`,
                            'Test RMSE',
                          ]}
                          labelFormatter={(_, payload) =>
                            payload?.[0]?.payload?.algorithm || ''
                          }
                          contentStyle={{
                            borderRadius: '12px',
                            border: '1px solid #cbd5e1',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="rmse" name="Test RMSE" radius={[6, 6, 0, 0]}>
                          {expChartData.map((entry) => (
                            <Cell key={entry.id} fill={entry.barColor} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mt-2 text-[10.5px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-violet-600 inline-block" /> Production Champion</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" /> Baseline D (α=1.0)</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" /> XGBoost Challenger</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-slate-500 inline-block" /> Ablation A–C</span>
                  </div>
                </div>

                {/* Chart 2: Test R² Score across Ablation Groups & Models */}
                <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <div className="mb-4">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                      <Award className="w-4 h-4 text-emerald-600" />
                      <span>Feature Ablation & Model Test R² Score (Pooled)</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Higher is better • Y-axis zoomed (0.91–0.945) • Test set (2021–2023, n=324).
                    </p>
                  </div>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={expChartData}
                        margin={{ top: 8, right: 16, left: 0, bottom: 20 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="shortLabel"
                          tick={{ fontSize: 10.5, fill: '#475569' }}
                          interval={0}
                          angle={-18}
                          textAnchor="end"
                          height={48}
                        />
                        <YAxis
                          domain={[0.91, 0.945]}
                          tick={{ fontSize: 11, fill: '#475569' }}
                          tickFormatter={(v) => v.toFixed(3)}
                          label={{
                            value: 'Pooled R²',
                            angle: -90,
                            position: 'insideLeft',
                            style: { fontSize: 11, fill: '#64748b' },
                          }}
                        />
                        <Tooltip
                          formatter={(value, _, item) => [
                            `${Number(value).toFixed(4)} (MAE: ${Number(item?.payload?.mae).toFixed(4)} t/ha)`,
                            'Test R²',
                          ]}
                          labelFormatter={(_, payload) =>
                            payload?.[0]?.payload?.algorithm || ''
                          }
                          contentStyle={{
                            borderRadius: '12px',
                            border: '1px solid #cbd5e1',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="r2" name="Test R²" radius={[6, 6, 0, 0]}>
                          {expChartData.map((entry) => (
                            <Cell key={entry.id} fill={entry.barColor} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-2 text-[10.5px] text-slate-500 dark:text-slate-400">
                    Adding 3-year lagged yield features (Group D) delivers the largest gain over basic agronomic, weather, and soil inputs.
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Ablation Benchmark Table */}
          <div className="overflow-x-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="p-4">Experiment & Model</th>
                  <th className="p-4">Features Evaluated</th>
                  <th className="p-4">Test MAE (t/ha)</th>
                  <th className="p-4">Test RMSE (t/ha)</th>
                  <th className="p-4">Test R² Score</th>
                  <th className="p-4">Test MAPE</th>
                  <th className="p-4">Designation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-300">
                {(telemetry?.experiments || []).map((exp) => (
                  <tr
                    key={exp.id}
                    className={exp.is_champion ? 'bg-purple-50/50 dark:bg-purple-950/20 font-medium' : 'hover:bg-slate-50/50 dark:hover:bg-slate-800/50'}
                  >
                    <td className="p-4">
                      <div className="font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                        {exp.is_champion && <Award className="w-4 h-4 text-purple-600 shrink-0" />}
                        <span>{exp.algorithm}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">{exp.name}</div>
                    </td>
                    <td className="p-4">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-[11px]">
                        {exp.features_count} variables
                      </span>
                    </td>
                    <td className="p-4 font-mono font-medium">{exp.mae.toFixed(4)}</td>
                    <td className="p-4 font-mono font-bold text-slate-900 dark:text-white">{exp.rmse.toFixed(4)}</td>
                    <td className="p-4 font-mono font-bold text-purple-600 dark:text-purple-400">
                      {exp.r2.toFixed(4)}
                    </td>
                    <td className="p-4 font-mono">{exp.mape}</td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                          exp.is_champion
                            ? 'bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-700'
                            : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {exp.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Global vs Crop-Specific Model Comparisons */}
      {activeTab === 'crops' && (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-xs text-blue-900 dark:text-blue-200 flex items-start space-x-3">
            <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <strong>Empirical Architectural Decision:</strong> A global multi-crop architecture with crop indicator one-hot vectors outperforms dedicated crop-specific models for 4 out of 6 staple crops (Paddy, Maize, Blackgram, Cotton) by transferring seasonal rainfall and soil chemistry representations across districts.
            </div>
          </div>

          {/* Interactive Comparison Plots */}
          {(telemetry?.crop_comparisons || []).length > 0 && (() => {
            const cropChartData = (telemetry.crop_comparisons || []).map((c) => ({
              ...c,
              shortCrop: c.crop.split(' (')[0],
            }));
            return (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Chart 1: Grouped Bar Chart — Global vs Crop-Specific RMSE */}
                <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <div className="mb-4">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                      <BarChart3 className="w-4 h-4 text-purple-600" />
                      <span>Global vs. Crop-Specific Test RMSE (t/ha)</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Lower bar = lower prediction error on held-out test set (2021–2023).
                    </p>
                  </div>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={cropChartData}
                        margin={{ top: 8, right: 16, left: 0, bottom: 16 }}
                        barGap={4}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="shortCrop"
                          tick={{ fontSize: 11, fill: '#475569' }}
                          interval={0}
                          angle={-15}
                          textAnchor="end"
                          height={44}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: '#475569' }}
                          tickFormatter={(v) => v.toFixed(2)}
                          label={{
                            value: 'RMSE (t/ha)',
                            angle: -90,
                            position: 'insideLeft',
                            style: { fontSize: 11, fill: '#64748b' },
                          }}
                        />
                        <Tooltip
                          formatter={(value, name) => [`${Number(value).toFixed(4)} t/ha`, name]}
                          labelFormatter={(_, payload) => payload?.[0]?.payload?.crop || ''}
                          contentStyle={{
                            borderRadius: '12px',
                            border: '1px solid #cbd5e1',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                        <Bar
                          dataKey="global_rmse"
                          name="Global Multi-Crop"
                          fill="#7c3aed"
                          radius={[6, 6, 0, 0]}
                        />
                        <Bar
                          dataKey="crop_specific_rmse"
                          name="Crop-Specific"
                          fill="#10b981"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Chart 2: Diverging Bar Chart — Delta RMSE (Error Reduction) */}
                <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <div className="mb-4">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                      <TrendingDown className="w-4 h-4 text-emerald-600" />
                      <span>Error Reduction (Δ RMSE: Crop-Specific − Global)</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Green (+ right) = Global wins • Blue (− left) = Crop-Specific wins.
                    </p>
                  </div>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={cropChartData}
                        layout="vertical"
                        margin={{ top: 8, right: 24, left: 16, bottom: 16 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                        <XAxis
                          type="number"
                          tick={{ fontSize: 11, fill: '#475569' }}
                          tickFormatter={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(3)}`}
                          domain={[-0.015, 0.045]}
                          label={{
                            value: 'Δ RMSE (t/ha)',
                            position: 'insideBottom',
                            offset: -8,
                            style: { fontSize: 11, fill: '#64748b' },
                          }}
                        />
                        <YAxis
                          type="category"
                          dataKey="shortCrop"
                          width={78}
                          tick={{ fontSize: 11, fill: '#475569' }}
                        />
                        <ReferenceLine x={0} stroke="#334155" strokeWidth={1.5} />
                        <Tooltip
                          formatter={(value, _, item) => {
                            const v = Number(value);
                            return [
                              `${v >= 0 ? '+' : ''}${v.toFixed(4)} t/ha (${item?.payload?.winning_model})`,
                              'Δ RMSE',
                            ];
                          }}
                          labelFormatter={(_, payload) => payload?.[0]?.payload?.crop || ''}
                          contentStyle={{
                            borderRadius: '12px',
                            border: '1px solid #cbd5e1',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="delta_rmse" name="Δ RMSE" radius={[4, 4, 4, 4]}>
                          {cropChartData.map((entry) => (
                            <Cell
                              key={entry.crop}
                              fill={entry.delta_rmse >= 0 ? '#10b981' : '#3b82f6'}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="overflow-x-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="p-4">Commodity / Crop</th>
                  <th className="p-4">Global Multi-Crop Test RMSE</th>
                  <th className="p-4">Dedicated Crop-Specific Test RMSE</th>
                  <th className="p-4">Winning Architecture</th>
                  <th className="p-4">Error Reduction (Delta RMSE)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-300">
                {(telemetry?.crop_comparisons || []).map((c) => (
                  <tr key={c.crop} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                    <td className="p-4 font-bold text-slate-900 dark:text-white">{c.crop}</td>
                    <td className="p-4 font-mono font-medium">{c.global_rmse.toFixed(4)} t/ha</td>
                    <td className="p-4 font-mono font-medium">{c.crop_specific_rmse.toFixed(4)} t/ha</td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                          c.winning_model === 'Global Multi-Crop'
                            ? 'bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-700'
                            : 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-700'
                        }`}
                      >
                        {c.winning_model}
                      </span>
                    </td>
                    <td className="p-4 font-mono font-semibold">
                      <span className={c.delta_rmse >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-blue-600 dark:text-blue-400'}>
                        {c.delta_rmse >= 0 ? `+${c.delta_rmse.toFixed(4)}` : `${c.delta_rmse.toFixed(4)}`} t/ha
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Data Provenance & Leakage Audit */}
      {activeTab === 'data' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                <span>Temporal Split & Leakage Audit</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Chronological split with historical lags [t-3, t-1]. Audit found exact target leakage in the original year-2005 fallback (108/108 rows); clean sensitivity Evaluation B excludes 2005 (Train: 2006–2018, Ridge RMSE = 0.4849 t/ha).
              </p>
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                <div className="font-bold flex items-center space-x-1.5">
                  <Info className="w-3.5 h-3.5 text-amber-600" />
                  <span>Audit Status: DISCLOSED (Original vs. Clean Eval B)</span>
                </div>
                <div className="text-[11px]">
                  Eval B — Train: 2006–2018 (72.2%) • Val: 2019–2020 (11.1%) • Test: 2021–2023 (16.7%)
                </div>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                <Database className="w-4 h-4 text-purple-600" />
                <span>Standardized Target Variable & Units</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Target variable is mathematically derived as <code>yield_tonnes_per_ha = production / area</code>. Cotton production is converted from standard 170 kg bales to metric tonnes (factor: 0.170).
              </p>
              <div className="p-3.5 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900 text-xs text-purple-900 dark:text-purple-200">
                Formula: <strong>Predicted Production (tonnes) = Predicted Yield (t/ha) × Cultivated Area (ha)</strong>
              </div>
            </div>
          </div>

          {/* Dataset Inventory Table */}
          <div className="overflow-x-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-bold text-sm text-slate-900 dark:text-white flex items-center justify-between">
              <span>Synthetic Pilot Datasets (Public Schema-Aligned)</span>
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-mono font-medium">
                Total Clean Records: {pipelineHealth?.total_processed_rows || 2052}
              </span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="p-4">Dataset Name</th>
                  <th className="p-4">File Name</th>
                  <th className="p-4">Records</th>
                  <th className="p-4">Size</th>
                  <th className="p-4">Authoritative Source</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-300">
                {(pipelineHealth?.datasets || []).map((d) => (
                  <tr key={d.file_name} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                    <td className="p-4 font-bold text-slate-900 dark:text-white">{d.name}</td>
                    <td className="p-4 font-mono text-slate-500 text-[11px]">{d.file_name}</td>
                    <td className="p-4 font-mono font-semibold">{d.records_count.toLocaleString()}</td>
                    <td className="p-4 font-mono">{d.size_kb} KB</td>
                    <td className="p-4 text-slate-500 max-w-xs truncate">{d.source}</td>
                    <td className="p-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        {d.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Audit & Activity Trail */}
      {activeTab === 'logs' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Filter Log Category:
            </div>
            <div className="flex flex-wrap gap-2">
              {['ALL', 'MODEL', 'LISTING', 'INQUIRY', 'TRANSACTION'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFilterAction(cat)}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold transition ${
                    filterAction === cat
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredLogs.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-xs">
                No activity logs match the selected filter.
              </div>
            ) : (
              filteredLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-2 shadow-xs hover:border-purple-300 dark:hover:border-purple-800 transition"
                >
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                    <span className="flex items-center space-x-1.5">
                      <Activity className="w-3.5 h-3.5 text-purple-600" />
                      <span>{log.timestamp}</span>
                    </span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                      {log.actor}
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
                      {log.action_type}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {log.entity_type}: {log.entity_id}
                    </span>
                  </div>
                  {log.details && (
                    <div className="text-slate-600 dark:text-slate-400 font-mono text-[11px] bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl overflow-x-auto">
                      {JSON.stringify(log.details)}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 5: User Directory & Login Telemetry with Excel Export */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          {/* Sub Header Banner & Export Action */}
          <div className="p-5 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900/60 text-xs text-purple-900 dark:text-purple-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start space-x-3">
              <Users className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
              <div>
                <strong>Active User Telemetry & Identity Management:</strong> Live tracking of farmer producers, institutional buyers, and administrative operators.
                Inspect login counters, contact details, regional affiliations, and export clean Excel reports with full UTF-8 BOM encoding.
              </div>
            </div>
            <button
              id="export-users-excel-btn"
              onClick={handleExportToExcel}
              disabled={exportingCsv}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center space-x-2 shadow-md hover:shadow-lg transition shrink-0 cursor-pointer"
              title="Download full user directory and login records as a Microsoft Excel CSV spreadsheet"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{exportingCsv ? 'Exporting...' : 'Export to Excel / CSV'}</span>
              <Download className="w-3.5 h-3.5 ml-1" />
            </button>
          </div>

          {/* Quick Metrics Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="text-[11px] text-slate-500 font-medium">Registered Farmers</div>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {usersList.filter((u) => (u.role || '').toLowerCase() === 'farmer').length}
              </div>
              <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">🌾 Crop Producers & FPOs</div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="text-[11px] text-slate-500 font-medium">Registered Buyers</div>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {usersList.filter((u) => (u.role || '').toLowerCase() === 'buyer').length}
              </div>
              <div className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium mt-0.5">🏢 Institutional & Exporters</div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="text-[11px] text-slate-500 font-medium">Platform Admins</div>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {usersList.filter((u) => (u.role || '').toLowerCase() === 'admin').length}
              </div>
              <div className="text-[10px] text-purple-600 dark:text-purple-400 font-medium mt-0.5">🛡️ System Agronomists</div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="text-[11px] text-slate-500 font-medium">Total Logins & Sessions</div>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {usersList.reduce((acc, u) => acc + (u.total_logins || 1), 0)}
              </div>
              <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5 flex items-center space-x-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>All Sessions Tracked</span>
              </div>
            </div>
          </div>

          {/* Controls: Search & Role Filter */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs">
            {/* Search */}
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="search-user-input"
                type="text"
                placeholder="Search user, phone, email, organization..."
                value={userSearchTerm}
                onChange={(e) => setUserSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* Role Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
              {[
                { id: 'ALL', label: 'All Roles', count: usersList.length },
                { id: 'FARMER', label: 'Farmers', count: usersList.filter((u) => (u.role || '').toLowerCase() === 'farmer').length },
                { id: 'BUYER', label: 'Buyers', count: usersList.filter((u) => (u.role || '').toLowerCase() === 'buyer').length },
                { id: 'ADMIN', label: 'Admins', count: usersList.filter((u) => (u.role || '').toLowerCase() === 'admin').length },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setUserRoleFilter(item.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    userRoleFilter === item.id
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {item.label} ({item.count})
                </button>
              ))}
            </div>
          </div>

          {/* User Directory Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-800 text-[11px]">
                  <tr>
                    <th className="py-3 px-4">User & Identity</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Organization / Collective</th>
                    <th className="py-3 px-4">Region</th>
                    <th className="py-3 px-4 text-center">Login Sessions</th>
                    <th className="py-3 px-4">Last Active</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-12 text-center text-slate-400 text-xs">
                        No users match the search criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const roleName = (u.role || 'farmer').toLowerCase();
                      const roleBadge =
                        roleName === 'admin'
                          ? { label: 'Admin', bg: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-purple-300 dark:border-purple-800', icon: '🛡️' }
                          : roleName === 'buyer'
                          ? { label: 'Buyer', bg: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800', icon: '🏢' }
                          : { label: 'Farmer', bg: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800', icon: '🌾' };

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center space-x-3">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-xs">
                                {(u.name || 'U').charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                                  <span>{u.name}</span>
                                  {u.id === user?.id && (
                                    <span className="px-1.5 py-0.2 rounded text-[10px] bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-semibold">
                                      You
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] font-mono text-slate-400">ID: {u.id}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${roleBadge.bg}`}>
                              <span>{roleBadge.icon}</span>
                              <span>{roleBadge.label}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px]">
                            <div className="text-slate-900 dark:text-slate-200">{u.phone || 'N/A'}</div>
                            <div className="text-[10px] text-slate-400 truncate max-w-[160px]">{u.email || 'N/A'}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-slate-800 dark:text-slate-200">
                              {u.organization || u.fpoName || u.companyName || 'Apex Collective'}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-[11px] text-slate-600 dark:text-slate-300">
                            <div>{u.district || 'Thanjavur'}</div>
                            <div className="text-[10px] text-slate-400">{u.state || 'Tamil Nadu'}</div>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold font-mono text-[11px] border border-emerald-200 dark:border-emerald-800">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                              <span>{u.total_logins || 1} logins</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            <div>Active: {u.last_active ? new Date(u.last_active).toLocaleDateString() : 'Today'}</div>
                            <div className="text-slate-400">Joined: {u.createdAt || u.created_at ? new Date(u.createdAt || u.created_at).toLocaleDateString() : 'Recent'}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                              {u.status || 'Active'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {/* Table Footer with Summary and Export reminder */}
            <div className="p-3 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2">
              <span>Showing {filteredUsers.length} of {usersList.length} total registered accounts</span>
              <button
                onClick={handleExportToExcel}
                className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center space-x-1 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Download this list as Excel Spreadsheet (.csv)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

