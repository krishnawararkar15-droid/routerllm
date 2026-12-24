import React, { useState, useEffect, useRef } from 'react';
const API_BASE = "/api/external";
import { 
  LayoutDashboard, 
  Key, 
  BarChart3, 
  Settings, 
  FileText, 
  Bell, 
  Search, 
  ArrowUpRight, 
  ArrowDownRight,
  ArrowRight,
  Plus,
  Zap,
  Layers,
  LogOut,
  CreditCard,
  Code2,
  Menu,
  X,
  RefreshCw,
  Shield,
  Sliders
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Link, useNavigate } from 'react-router-dom';
import { ProfilePopup } from './ProfilePopup';
import { fetchMergedStats } from '../lib/dashboardStats';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const processChartData = (requests: any[], filter: string) => {
  const now = new Date();
  const safeRequests = requests || [];

  if (filter === '24h') {
    // Rolling last 24 hours in chronological order ending at the current hour
    const buckets: { name: string; key: string; requests: number }[] = [];
    const indexByKey: Record<string, number> = {};
    for (let i = 23; i >= 0; i--) {
      const d = new Date(now);
      d.setMinutes(0, 0, 0);
      d.setHours(d.getHours() - i);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}`;
      const label = `${String(d.getHours()).padStart(2, '0')}:00`;
      indexByKey[key] = buckets.length;
      buckets.push({ name: label, key, requests: 0 });
    }
    safeRequests.forEach((r: any) => {
      const d = new Date(r.created_at);
      if (isNaN(d.getTime())) return;
      const diffHours = (now.getTime() - d.getTime()) / (1000 * 60 * 60);
      if (diffHours < 0 || diffHours > 24) return;
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}`;
      if (key in indexByKey) {
        buckets[indexByKey[key]].requests += 1;
      }
    });
    return buckets.map(({ name, requests }) => ({ name, requests }));
  }

  if (filter === '7d') {
    const buckets: { name: string; key: string; requests: number }[] = [];
    const indexByKey: Record<string, number> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = d.toDateString();
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      indexByKey[key] = buckets.length;
      buckets.push({ name: label, key, requests: 0 });
    }
    safeRequests.forEach((r: any) => {
      const d = new Date(r.created_at);
      if (isNaN(d.getTime())) return;
      const key = d.toDateString();
      if (key in indexByKey) {
        buckets[indexByKey[key]].requests += 1;
      }
    });
    return buckets.map(({ name, requests }) => ({ name, requests }));
  }

  if (filter === '30d') {
    const buckets: { name: string; key: string; requests: number }[] = [];
    const indexByKey: Record<string, number> = {};
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = d.toDateString();
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      indexByKey[key] = buckets.length;
      buckets.push({ name: label, key, requests: 0 });
    }
    safeRequests.forEach((r: any) => {
      const d = new Date(r.created_at);
      if (isNaN(d.getTime())) return;
      const key = d.toDateString();
      if (key in indexByKey) {
        buckets[indexByKey[key]].requests += 1;
      }
    });
    return buckets.map(({ name, requests }) => ({ name, requests }));
  }

  // 'All' — properly aggregate counts per calendar day chronologically
  const dayCounts = new Map<number, { name: string; requests: number }>();
  safeRequests.forEach((r: any) => {
    const d = new Date(r.created_at);
    if (isNaN(d.getTime())) return;
    d.setHours(0, 0, 0, 0);
    const ts = d.getTime();
    const existing = dayCounts.get(ts);
    if (existing) {
      existing.requests += 1;
    } else {
      dayCounts.set(ts, {
        name: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        requests: 1,
      });
    }
  });
  if (dayCounts.size === 0) return [{ name: 'No Data', requests: 0 }];
  return Array.from(dayCounts.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, val]) => val);
};

const defaultSparklineData = [
  { v: 40 }, { v: 70 }, { v: 45 }, { v: 90 }, { v: 65 }, { v: 80 }, { v: 95 }
];

const StatCard = ({ title, value, change, trend, id, sparkline }: { title: string, value: string, change: string, trend: 'up' | 'down', id?: string, sparkline?: { v: number }[] }) => (
  <div className="bg-white/[0.03] backdrop-blur-2xl border border-white/[0.06] rounded-xl p-3 sm:p-[24px] relative overflow-hidden group">
    {/* Top Glow */}
    <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-50" />
    
    <div className="flex justify-between items-start mb-1.5 sm:mb-2">
      <span className="text-[8px] sm:text-[9px] font-bold text-white/40 uppercase tracking-widest">{title}</span>
      <div className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded-full text-[8px] sm:text-[9px] font-bold text-white/60 flex items-center gap-1">
        {trend === 'up' ? <ArrowUpRight className="w-2 h-2 sm:w-2.5 sm:h-2.5" /> : <ArrowDownRight className="w-2 h-2 sm:w-2.5 sm:h-2.5" />}
        {change}
      </div>
    </div>
    
    <div id={id} className="text-lg sm:text-[28px] font-bold text-white mb-2 sm:mb-4 tracking-tight leading-none">{value}</div>
    
    {/* Sparkline */}
    <div className="h-4 sm:h-6 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={sparkline && sparkline.length > 0 ? sparkline : defaultSparklineData}>
          <Bar 
            dataKey="v" 
            fill="white" 
            radius={[1, 1, 0, 0]} 
            opacity={0.18}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  </div>
);

export const Dashboard = () => {
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [profilePopupOpen, setProfilePopupOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState('24h');
  const [searchQuery, setSearchQuery] = useState('')
  const [showUpgradePopup, setShowUpgradePopup] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const userKey = localStorage.getItem('routellm_key');
  const userEmail = localStorage.getItem('routellm_email') || '';

  const chartData = React.useMemo(() => {
    return processChartData(stats?.chart_requests || stats?.recent_requests || [], activeFilter);
  }, [stats, activeFilter]);

  const filteredRequests = (stats?.recent_requests || []).filter((req: any) => {
    if (!searchQuery.trim()) return true
    const query = searchQuery.toLowerCase()
    return (
      req.model_used?.toLowerCase().includes(query) ||
      req.prompt_type?.toLowerCase().includes(query) ||
      req.subscription_key?.toLowerCase().includes(query)
    )
  })

  const plan = localStorage.getItem('routellm_plan') || 'free'

  const handleNewKey = () => {
    if (plan === 'free') {
      setShowUpgradePopup(true)
    } else {
      navigate('/dashboard/keys')
    }
  }

  useEffect(() => {
    if (!userKey) { navigate('/login'); return; }
    setLoading(true);
    fetchMergedStats(userKey)
      .then(d => { setStats(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const SectionLabel = ({ label }: { label: string }) => (
    <div className="px-3 pt-5 pb-1.5">
      <span style={{ fontSize: '9px', fontWeight: 700, color: 'rgba(255,255,255,0.18)', textTransform: 'uppercase', letterSpacing: '0.2em' }}>{label}</span>
    </div>
  );

  const NavItem = ({ icon: Icon, label, active = false, to = "#", badge }: { icon: any, label: string, active?: boolean, to?: string, badge?: string }) => (
    <Link
      to={to}
      className="flex items-center gap-3 px-3 py-1.5 rounded-xl transition-all w-full mb-1"
      style={active ? {
        background: 'rgba(255,255,255,0.07)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        border: '1px solid rgba(255,255,255,0.12)',
        boxShadow: '0 4px 12px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.08)',
        color: '#ffffff'
      } : {
        background: 'rgba(255,255,255,0.03)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        border: '1px solid rgba(255,255,255,0.06)',
        boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
        color: 'rgba(255,255,255,0.45)'
      }}
    >
      <Icon className="w-3.5 h-3.5 flex-shrink-0" style={active ? { color: '#60a5fa' } : { color: 'rgba(255,255,255,0.4)' }} />
      <span className="text-[12px] font-medium flex-1">{label}</span>
      {badge && <span className="bg-blue-600 text-white text-[8px] font-bold px-1.5 py-0.5 rounded">{badge}</span>}
    </Link>
  );

  const SidebarContent = () => (
    <div className="flex flex-col h-full" style={{ background: 'transparent' }}>
      <div className="px-5 py-6" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'transparent' }}>
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-white rounded-lg flex items-center justify-center flex-shrink-0">
            <Layers className="text-black w-4 h-4" />
          </div>
          <span className="text-[15px] font-extrabold tracking-tight">LLMLite</span>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-3">

        <SectionLabel label="Navigation" />
        <NavItem icon={LayoutDashboard} label="Dashboard" to="/dashboard" />
        <NavItem icon={Key} label="API Keys" to="/dashboard/keys" />
        <NavItem icon={BarChart3} label="Usage" to="/dashboard/usage" />
        <NavItem icon={FileText} label="Integration" to="/docs" />

        <SectionLabel label="Routing" />
        <NavItem icon={Zap} label="Auto Routing" to="/dashboard/routing" />
        <NavItem icon={Settings} label="Manual Override" to="/dashboard/override" />
        <NavItem icon={Sliders} label="Custom Rules" to="/dashboard/rules" badge="PRO" />

        <SectionLabel label="Cost Control" />
        <NavItem icon={Bell} label="Budget Alerts" to="/dashboard/alerts" badge="PRO" />

        <SectionLabel label="Model Access" />
        <NavItem icon={Layers} label="100+ Models" to="/dashboard/models" badge="PRO" />

        <SectionLabel label="Developer Tools" />
        <NavItem icon={FileText} label="Cost Transparency" to="/dashboard/cost" />

        <SectionLabel label="Plans & Security" />
        <NavItem icon={CreditCard} label="Free Tier" to="/dashboard/freetier" />
        <NavItem icon={Shield} label="Secure & Private" to="/dashboard/security" />

        <SectionLabel label="Key Management" />
        <NavItem icon={Key} label="Multiple Keys" to="/dashboard/multiplekeys" />

      </div>

      {/* Upgrade Banner for Free Users */}
      {(() => {
        const plan = localStorage.getItem('routellm_plan') || 'free';
        if (plan === 'free') {
          return (
            <div className="mx-3 mb-3 bg-gradient-to-br from-blue-600/20 to-purple-600/20 border border-blue-500/30 rounded-xl p-3">
              <p className="text-white text-xs font-semibold mb-1">⚡ Upgrade to Pro</p>
              <p className="text-gray-400 text-xs mb-2">Unlock all models and features</p>
              <a href="/dashboard/billing" className="block text-center bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium py-2 rounded-lg transition-all">
                Upgrade — $29/mo
              </a>
            </div>
          );
        }
        return null;
      })()}

      <div ref={profileRef} style={{ borderTop: '1px solid rgba(255,255,255,0.06)', background: '#09090b' }} className="p-3 relative">
        <div 
          className="flex items-center gap-3 px-2 py-2 mb-1 cursor-pointer hover:bg-white/5 rounded-lg transition-all"
          onClick={() => setProfilePopupOpen(!profilePopupOpen)}
        >
          <div className="w-8 h-8 rounded-full flex items-center justify-center text-black text-xs font-bold flex-shrink-0" style={{ background: 'linear-gradient(135deg, #3b82f6, #60a5fa)', boxShadow: '0 0 12px rgba(59,130,246,0.4)' }}>
            {userEmail ? userEmail[0].toUpperCase() : 'K'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[12px] font-bold text-white truncate">{userEmail || 'User'}</div>
            <div className="text-[9px] text-white/30 uppercase tracking-wider">{(stats?.plan ?? 'free').charAt(0).toUpperCase() + (stats?.plan ?? 'free').slice(1)} Plan</div>
          </div>
        </div>
        
        {profilePopupOpen && (
          <ProfilePopup 
            userEmail={userEmail} 
            userPlan={stats?.plan || 'free'} 
            onClose={() => setProfilePopupOpen(false)} 
          />
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-black text-white flex font-sans">
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm z-40 lg:hidden"
            />
            <motion.aside 
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 w-64 bg-[#050505] border-r border-white/[0.06] z-50 lg:hidden overflow-y-auto"
            >
              <div className="absolute top-4 right-4">
                <button 
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-2 text-white/40 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar */}
      <aside className="w-64 flex flex-col hidden lg:flex" style={{ background: '#09090b', borderRight: '1px solid rgba(255,255,255,0.06)' }}>
        <SidebarContent />
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-black">
        {/* Header */}
        <header className="h-14 border-b border-white/[0.06] flex items-center justify-between px-4 sm:px-8 bg-black/80 backdrop-blur-xl sticky top-0 z-20">
          <div className="flex items-center gap-3 sm:gap-4 flex-1 max-w-xl">
            <button 
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-white/40 hover:text-white transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20" />
              <input 
                type="text" 
                placeholder="Search requests..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white/5 border border-white/[0.06] rounded-full pl-9 pr-4 py-1.5 text-[12px] sm:text-[13px] focus:outline-none focus:ring-2 focus:ring-[#3b82f6]/50 transition-all"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button onClick={() => {
              if (!userKey) return;
              setLoading(true);
              fetchMergedStats(userKey)
                .then(d => { setStats(d); setLoading(false); })
                .catch(() => setLoading(false));
            }} className="hidden sm:block p-2 text-white/40 hover:text-white transition-colors">
              <RefreshCw className="w-4.5 h-4.5" />
            </button>
            <button
              onClick={handleNewKey}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2"
            >
              + New Key
            </button>
          </div>
        </header>

{/* Dashboard Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-[32px] bg-black">
          <div className="max-w-7xl mx-auto space-y-3 sm:space-y-[16px]">
            {/* Stats Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-[16px]">
              <StatCard title="Total Requests" value={loading ? '...' : (stats?.total_requests ?? 0).toLocaleString()} change={stats?.requests_change ?? '+0.0%'} trend={stats?.requests_trend ?? 'up'} sparkline={stats?.sparklines?.requests} />
              <StatCard title="Total Tokens" value={loading ? '...' : (stats?.total_tokens ?? 0).toLocaleString()} change={stats?.tokens_change ?? '+0.0%'} trend={stats?.tokens_trend ?? 'up'} sparkline={stats?.sparklines?.tokens} />
              <StatCard title="Total Savings" value={loading ? '...' : '$' + (stats?.total_savings ?? 0).toFixed(2)} change={stats?.savings_change ?? '+0.0%'} trend={stats?.savings_trend ?? 'up'} sparkline={stats?.sparklines?.savings} />
              <StatCard title="Avg. Latency" value={loading ? '...' : `${stats?.avg_latency_ms ?? 142}ms`} change={stats?.latency_change ?? '-12ms'} trend={stats?.latency_trend ?? 'up'} sparkline={stats?.sparklines?.latency} />
            </div>

            {/* Chart Section */}
            <div className="bg-white/[0.03] backdrop-blur-2xl border border-white/[0.06] rounded-xl p-3 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
                <div>
                  <h3 className="text-sm sm:text-base font-bold">Requests Overview</h3>
                  <p className="text-[10px] sm:text-[11px] text-white/40">Real-time traffic across all routed models</p>
                </div>
                <div className="flex gap-1 bg-white/5 p-1 rounded-lg self-start">
                  {['24h', '7d', '30d', 'All'].map((range) => (
                    <button 
                      key={range}
                      onClick={() => setActiveFilter(range)}
                      className={cn(
                        "px-3 py-1 rounded-md text-sm font-semibold transition-all cursor-pointer",
                        activeFilter === range ? "bg-white text-black" : "text-gray-400 hover:text-white"
                      )}
                    >
                      {range}
                    </button>
                  ))}
                </div>
              </div>
              <div className="h-[180px] sm:h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="colorRequests" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.28}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" vertical={false} />
                    <XAxis 
                      dataKey="name" 
                      stroke="#ffffff30" 
                      fontSize={10} 
                      tickLine={false} 
                      axisLine={false}
                      minTickGap={24}
                    />
                    <YAxis 
                      stroke="#ffffff30" 
                      fontSize={10} 
                      tickLine={false} 
                      axisLine={false}
                      allowDecimals={false}
                      width={32}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0f1623', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                      labelStyle={{ color: 'rgba(255,255,255,0.6)', fontSize: 11, marginBottom: 4 }}
                      itemStyle={{ color: '#fff', fontSize: 12 }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="requests" 
                      stroke="#3b82f6" 
                      strokeWidth={2.25}
                      fillOpacity={1} 
                      fill="url(#colorRequests)" 
                      activeDot={{ r: 4, fill: '#3b82f6', stroke: '#ffffff', strokeWidth: 1.5 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              {!loading && chartData.every((d: any) => d.requests === 0) && (
                <p className="text-center text-white/40 text-sm mt-4">No requests in this period yet</p>
              )}
            </div>

            {/* Recent Activity Table */}
            <div className="bg-white/[0.03] backdrop-blur-2xl border border-white/[0.06] rounded-xl overflow-hidden">
              <div className="p-3 sm:p-5 border-b border-white/[0.06] flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-bold">Recent Requests</h3>
                <Link to="/dashboard/usage" className="text-[10px] sm:text-[11px] font-bold text-[#3b82f6] hover:text-[#60a5fa] transition-colors flex items-center gap-1">
                  View All <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left min-w-[500px] sm:min-w-0">
                  <thead>
                    <tr className="border-b border-white/[0.06]">
                      <th className="px-3 sm:px-6 py-3 text-[8px] sm:text-[9px] font-bold text-white/30 uppercase tracking-widest">Model</th>
                      <th className="px-3 sm:px-6 py-3 text-[8px] sm:text-[9px] font-bold text-white/30 uppercase tracking-widest">Type</th>
                      <th className="px-3 sm:px-6 py-3 text-[8px] sm:text-[9px] font-bold text-white/30 uppercase tracking-widest">Tokens</th>
                      <th className="px-3 sm:px-6 py-3 text-[8px] sm:text-[9px] font-bold text-white/30 uppercase tracking-widest">Cost</th>
                      <th className="px-3 sm:px-6 py-3 text-[8px] sm:text-[9px] font-bold text-white/30 uppercase tracking-widest text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {loading ? (
                      <tr><td colSpan={5} className="text-center py-8 text-white/30 text-sm">Loading...</td></tr>
                    ) : filteredRequests.length === 0 ? (
                      <tr><td colSpan={5} className="text-center py-8 text-white/30 text-sm">{searchQuery ? `No requests found for "${searchQuery}"` : 'No requests yet. Make your first API call!'}</td></tr>
                    ) : filteredRequests.map((req: any, i: number) => (
                      <tr key={i} className="h-[44px] hover:bg-white/[0.02] transition-colors">
                        <td className="px-6 py-2">
                          <div className="flex items-center gap-2">
                            <div className="w-1.5 h-1.5 rounded-full bg-[#3b82f6]" />
                            <span className="text-[13px] font-bold text-white">{req.model_used}</span>
                          </div>
                        </td>
                        <td className="px-6 py-2">
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[9px] font-bold",
                            req.prompt_type === 'SIMPLE' ? 'bg-[#3b82f6]/20 text-[#3b82f6]' :
                            req.prompt_type === 'COMPLEX' ? 'bg-purple-500/20 text-purple-400' :
                            req.prompt_type === 'CUSTOM_RULE' ? 'bg-emerald-500/20 text-emerald-400' :
                            'bg-amber-500/20 text-amber-400'
                          )}>{req.prompt_type}</span>
                        </td>
                        <td className="px-6 py-2 text-[13px] text-white/60">{Number(req.tokens_used ?? 0).toLocaleString()}</td>
                        <td className="px-6 py-2 text-[13px] font-bold text-white">${Number(req.cost_usd ?? 0).toFixed(4)}</td>
                        <td className="px-6 py-2 text-[13px] text-white/30 text-right">{new Date(req.created_at).toLocaleTimeString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </main>

      {showUpgradePopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-8 max-w-sm w-full mx-4 text-center">
            <div className="text-4xl mb-4">🔒</div>
            <h3 className="text-white text-xl font-bold mb-2">Multiple API Keys</h3>
            <p className="text-gray-400 text-sm mb-6">
              Create multiple API keys to separate projects and track usage independently. Available on Pro plan.
            </p>
            <a
              href="/dashboard/billing"
              className="block bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-xl mb-3 transition-all"
            >
              Upgrade to Pro — $29/mo →
            </a>
            <button
              onClick={() => setShowUpgradePopup(false)}
              className="text-gray-500 text-sm hover:text-gray-300"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

