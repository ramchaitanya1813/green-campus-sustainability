import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Droplets,
  Leaf,
  Lightbulb,
  MapPin,
  Menu,
  Recycle,
  ShieldCheck,
  Sprout,
  Sun,
  TrendingUp,
  Trophy,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { ASSETS, CAMPUS_LOCATIONS, CAMPUS_REDUCTION_SUGGESTIONS } from '../constants';
import { useAuth } from '../context/AuthContext';
import { fetchPublicStats, fetchSustainabilityTips } from '../services/firestoreService';
import type { PublicCampusStats, SustainabilityTip } from '../types';
import { AnimatedCounter, BrandMark, ResilientImage } from '../components/ui/Primitives';
import { ReductionSuggestionsSection } from '../components/ReductionSuggestionsSection';
import {
  QuickSearchItem,
  QuickSearchPalette,
  QuickSearchTrigger,
  useQuickSearchHotkey,
} from '../components/QuickSearchPalette';

const FEATURE_ITEMS = [
  {
    num: '01',
    title: 'Structured Issue Reporting',
    desc: 'Students report water leaks, idle electricity, waste overflow, pollution, or neglected green spaces with building-level precision and urgency.',
    icon: ClipboardCheck,
    span: 'lg:col-span-2',
  },
  {
    num: '02',
    title: 'Live Resolution Tracking',
    desc: 'Follow every submitted ticket from Pending to In Progress and Resolved with timestamped remarks from facilities administrators.',
    icon: CheckCircle2,
    span: 'lg:col-span-1',
  },
  {
    num: '03',
    title: 'Verified Campus Analytics',
    desc: 'Monthly submission trends, category breakdowns, and real resolution rates derived strictly from Cloud Firestore records.',
    icon: BarChart3,
    span: 'lg:col-span-1',
  },
  {
    num: '04',
    title: 'Role-Based Governance',
    desc: 'Dedicated student and administrator portals backed by verified Firebase Authentication and hardened security rules.',
    icon: ShieldCheck,
    span: 'lg:col-span-2',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Report',
    desc: 'Capture an environmental issue with its campus zone, building block, category, and priority level.',
  },
  {
    step: '02',
    title: 'Track',
    desc: 'Receive an instant report ID and follow every status change inside your personal tracking timeline.',
  },
  {
    step: '03',
    title: 'Resolve',
    desc: 'Facilities administrators review open tickets, assign actions, add remarks, and record resolution notes.',
  },
  {
    step: '04',
    title: 'Improve',
    desc: 'Use verified category trends and campus sustainability tips to prevent recurring resource waste.',
  },
];

const SDGS = [
  {
    num: 'SDG 6',
    title: 'Clean Water & Sanitation',
    desc: 'Curb avoidable potable water loss by surfacing dripping taps, pipe leaks, and fixture faults immediately.',
    icon: Droplets,
  },
  {
    num: 'SDG 7',
    title: 'Affordable & Clean Energy',
    desc: 'Reduce idle electricity demand in empty lecture halls, labs, and corridors across academic schedules.',
    icon: Zap,
  },
  {
    num: 'SDG 11',
    title: 'Sustainable Communities',
    desc: 'Keep quads, walkways, and student residences clean, safe, and well-maintained through shared stewardship.',
    icon: Sprout,
  },
  {
    num: 'SDG 12',
    title: 'Responsible Consumption',
    desc: 'Promote waste segregation, reusable bottles, and timely collection before bins overflow.',
    icon: Recycle,
  },
  {
    num: 'SDG 13',
    title: 'Climate Action',
    desc: 'Turn everyday student observations into measurable maintenance cycles and low-carbon habits.',
    icon: Wind,
  },
];

export const LandingPage: React.FC = () => {
  const { user, isAdmin, isWorker } = useAuth();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [stats, setStats] = useState<PublicCampusStats | null>(null);
  const [tips, setTips] = useState<SustainabilityTip[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  useQuickSearchHotkey(openSearch);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    void fetchPublicStats().then(setStats);
    void fetchSustainabilityTips()
      .then((list) => setTips(list.slice(0, 3)))
      .catch(() => setTips([]));
  }, []);

  const dashboardPath = isAdmin ? '/admin' : isWorker ? '/worker' : '/student';
  const resolutionRate =
    stats && stats.totalReports > 0
      ? Math.round((stats.resolvedReports / stats.totalReports) * 100)
      : 0;

  const jumpToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const searchItems = useMemo<QuickSearchItem[]>(() => {
    const items: QuickSearchItem[] = [
      {
        id: 'lp-report',
        group: 'Quick Access',
        title: 'Report an Environmental Issue',
        subtitle: 'Log water leaks, electricity waste, pollution, or maintenance concerns at LBRCE',
        keywords: 'submit complaint new issue report',
        icon: ClipboardCheck,
        action: () => navigate(user && !isAdmin && !isWorker ? '/student/report' : '/auth?mode=register&role=student'),
      },
      {
        id: 'lp-status',
        group: 'Quick Access',
        title: 'Track Problem Status',
        subtitle: stats
          ? `${stats.totalReports} total · ${stats.pendingReports} pending · ${stats.inProgressReports} in progress · ${resolutionRate}% resolved`
          : 'Sign in to check live Pending, In Progress, and Resolved report timelines',
        keywords: 'problem status tracker pending progress resolved live',
        icon: Compass,
        trailing: stats ? `${resolutionRate}% resolved` : 'Live',
        trailingTone: 'forest',
        action: () => navigate(user ? (isAdmin ? '/admin/manage' : isWorker ? '/worker' : '/student/track') : '/auth?mode=login'),
      },
      {
        id: 'lp-rankings',
        group: 'Quick Access',
        title: 'Student & Branch Rankings',
        subtitle: isAdmin
          ? 'Open valid solved-report rankings and branch success bar graph'
          : 'Admin rankings by valid solved reports & student eco leaderboard',
        keywords: 'rankings leaderboard top students branch bar graph',
        icon: Trophy,
        trailing: isAdmin ? 'Admin' : 'Sign in',
        trailingTone: 'muted',
        action: () =>
          navigate(
            isAdmin
              ? '/admin/leaderboard'
              : user && !isWorker
                ? '/student/leaderboard'
                : '/auth?mode=admin',
          ),
      },
      {
        id: 'lp-activity',
        group: 'Quick Access',
        title: 'Verified Campus Activity',
        subtitle: 'View live Firestore submission counts and resolution rate',
        keywords: 'metrics stats numbers overview',
        icon: BarChart3,
        action: () => jumpToSection('campus-stats'),
      },
      {
        id: 'lp-how',
        group: 'Quick Access',
        title: 'How It Works',
        subtitle: 'Report → Track → Resolve → Improve workflow',
        icon: CheckCircle2,
        action: () => jumpToSection('how-it-works'),
      },
      {
        id: 'lp-worker',
        group: 'Quick Access',
        title: 'Field Worker Portal',
        subtitle: 'View assigned repairs and upload completion updates',
        keywords: 'plumber electrician gardener worker maintenance login',
        icon: ShieldCheck,
        action: () => navigate(isWorker ? '/worker' : '/auth?mode=worker'),
      },
      {
        id: 'lp-admin',
        group: 'Quick Access',
        title: 'Administrator Console',
        subtitle: 'Manage issues, verify reports, view rankings, and branch charts',
        keywords: 'admin console login dashboard',
        icon: ShieldCheck,
        action: () => navigate(isAdmin ? '/admin' : '/auth?mode=admin'),
      },
    ];

    CAMPUS_REDUCTION_SUGGESTIONS.forEach((group) => {
      items.push({
        id: `lp-sug-${group.topic}`,
        group: 'Suggestions & Tips',
        title: group.topic,
        subtitle: group.summary,
        keywords: group.actions.map((a) => `${a.title} ${a.detail}`).join(' '),
        icon: Lightbulb,
        trailing: `${group.actions.length} actions`,
        trailingTone: 'forest',
        action: () => jumpToSection('suggestions'),
      });
    });

    tips.forEach((tip) => {
      items.push({
        id: `lp-tip-${tip.tipId}`,
        group: 'Suggestions & Tips',
        title: tip.title,
        subtitle: `${tip.category} · ${tip.description}`,
        icon: Leaf,
        action: () => jumpToSection('sustainability'),
      });
    });

    CAMPUS_LOCATIONS.forEach((place) => {
      items.push({
        id: `lp-place-${place}`,
        group: 'LBRCE Places',
        title: place,
        subtitle: 'Report or inspect campus sustainability issues here',
        keywords: 'mylavaram lbrce campus block canteen library garden',
        icon: MapPin,
        action: () => navigate(user && !isAdmin && !isWorker ? '/student/report' : '/auth?mode=register&role=student'),
      });
    });

    return items;
  }, [user, isAdmin, isWorker, stats, resolutionRate, tips, navigate, jumpToSection]);

  return (
    <div id="home" className="min-h-screen bg-[#F8FAF7] text-[#17231C]">
      {/* Sticky Navbar */}
      <header
        className={`sticky top-0 z-30 transition-colors duration-200 ${
          scrolled
            ? 'bg-[#F8FAF7]/88 backdrop-blur-md border-b border-[#E3EAE4]'
            : 'bg-[#F8FAF7]/70 backdrop-blur-xs border-b border-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a href="#home" className="focus:outline-none">
            <BrandMark className="text-2xl sm:text-[1.65rem]" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#526059]">
            <a href="#home" className="hover:text-[#14532D] transition-colors whitespace-nowrap shrink-0">
              Home
            </a>
            <a href="#features" className="hover:text-[#14532D] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#14532D] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#suggestions" className="hover:text-[#14532D] transition-colors whitespace-nowrap shrink-0">
              Suggestions
            </a>
            <a href="#about" className="hover:text-[#14532D] transition-colors whitespace-nowrap shrink-0">
              About
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-4 shrink-0">
            {user ? (
              <Link
                to={dashboardPath}
                className="px-4 py-2 text-sm font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/auth?mode=login"
                  className="text-sm font-medium text-[#17231C] hover:text-[#14532D] transition-colors whitespace-nowrap shrink-0"
                >
                  Login
                </Link>
                <Link
                  to="/auth?mode=register&role=student"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenu((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden w-10 h-10 rounded-lg border border-[#E3EAE4] bg-white flex items-center justify-center text-[#17231C] cursor-pointer"
          >
            {mobileMenu ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {mobileMenu && (
          <div className="md:hidden border-t border-[#E3EAE4] bg-white px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-2.5 text-sm font-medium text-[#526059]">
              <a href="#home" onClick={() => setMobileMenu(false)} className="py-1">Home</a>
              <a href="#features" onClick={() => setMobileMenu(false)} className="py-1">Features</a>
              <a href="#how-it-works" onClick={() => setMobileMenu(false)} className="py-1">How It Works</a>
              <a href="#sustainability" onClick={() => setMobileMenu(false)} className="py-1">Sustainability</a>
              <a href="#suggestions" onClick={() => setMobileMenu(false)} className="py-1">Suggestions</a>
              <a href="#about" onClick={() => setMobileMenu(false)} className="py-1">About</a>
            </div>
            <div className="pt-3 border-t border-[#E3EAE4] flex items-center gap-3">
              {user ? (
                <Link
                  to={dashboardPath}
                  onClick={() => setMobileMenu(false)}
                  className="flex-1 text-center px-4 py-2.5 text-sm font-medium text-white bg-[#14532D] rounded-lg"
                >
                  Open Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/auth?mode=login"
                    onClick={() => setMobileMenu(false)}
                    className="flex-1 text-center px-4 py-2.5 text-sm font-medium text-[#17231C] border border-[#E3EAE4] rounded-lg"
                  >
                    Login
                  </Link>
                  <Link
                    to="/auth?mode=register&role=student"
                    onClick={() => setMobileMenu(false)}
                    className="flex-1 text-center px-4 py-2.5 text-sm font-medium text-white bg-[#14532D] rounded-lg"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[560px] bg-gradient-to-b from-[#EEF4EF]/75 via-[#F8FAF7] to-transparent pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5 space-y-6"
            >
              <p className="text-sm font-medium text-[#14532D]">
                Small Actions. Greener Tomorrow.
              </p>
              <h1 className="text-[clamp(2.25rem,4.1vw,3.5rem)] font-bold tracking-[-0.03em] leading-[1.08] text-[#17231C]">
                Building a Greener Campus, Together.
              </h1>
              <p className="text-base sm:text-lg text-[#526059] leading-relaxed max-w-xl">
                One campus. One community. One sustainable future. Report environmental issues,
                track improvements and make your campus a better place.
              </p>
              <div className="pt-1 space-y-3">
                <QuickSearchTrigger
                  variant="hero"
                  onClick={openSearch}
                  placeholder="Search rankings, problem status, tips, LBRCE places..."
                />
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-[#526059]">
                  <button
                    type="button"
                    onClick={openSearch}
                    className="hover:text-[#14532D] underline-offset-4 hover:underline transition-colors cursor-pointer"
                  >
                    Problem status
                  </button>
                  <span aria-hidden="true">·</span>
                  <Link
                    to={isAdmin ? '/admin/leaderboard' : user && !isWorker ? '/student/leaderboard' : '/auth?mode=admin'}
                    className="hover:text-[#14532D] underline-offset-4 hover:underline transition-colors"
                  >
                    Rankings
                  </Link>
                  <span aria-hidden="true">·</span>
                  <a
                    href="#suggestions"
                    className="hover:text-[#14532D] underline-offset-4 hover:underline transition-colors"
                  >
                    Suggestions
                  </a>
                  <span aria-hidden="true">·</span>
                  <Link
                    to={user ? dashboardPath : '/auth?mode=register&role=student'}
                    className="font-semibold text-[#14532D] inline-flex items-center gap-1 hover:underline underline-offset-4"
                  >
                    {user ? 'Open Dashboard' : 'Get Started'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </motion.div>

            {/* Hero Illustration with subtle floating glass cards */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 relative"
            >
              <div className="rounded-2xl overflow-hidden border border-[#E3EAE4] bg-white shadow-sm aspect-[16/10]">
                <ResilientImage
                  src={ASSETS.heroCampus}
                  alt="Modern green educational campus with solar panels, timber architecture, cycling lanes, and landscaped gardens"
                  className="w-full h-full object-cover"
                  fallbackTitle="Green Campus Illustration"
                />
              </div>

              {/* Floating info cards */}
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                className="hidden sm:flex items-center gap-3 absolute -top-4 left-6 bg-white/90 backdrop-blur-md border border-[#E3EAE4] rounded-xl px-4 py-2.5 shadow-sm"
              >
                <div className="w-8 h-8 rounded-lg bg-[#EEF4EF] text-[#14532D] flex items-center justify-center shrink-0">
                  <Droplets className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#17231C]">Water Saved</div>
                  <div className="text-[11px] text-[#526059]">Leak-alert reporting active</div>
                </div>
              </motion.div>

              <motion.div
                animate={{ y: [0, 6, 0] }}
                transition={{ duration: 6.2, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
                className="hidden sm:flex items-center gap-3 absolute top-8 -right-3 bg-white/90 backdrop-blur-md border border-[#E3EAE4] rounded-xl px-4 py-2.5 shadow-sm"
              >
                <div className="w-8 h-8 rounded-lg bg-[#EEF4EF] text-[#14532D] flex items-center justify-center shrink-0">
                  <Sun className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#17231C]">Energy Efficiency</div>
                  <div className="text-[11px] text-[#526059]">Idle load monitoring</div>
                </div>
              </motion.div>

              <motion.div
                animate={{ y: [0, -5, 0] }}
                transition={{ duration: 5.8, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
                className="hidden sm:flex items-center gap-3 absolute -bottom-4 left-10 bg-white/90 backdrop-blur-md border border-[#E3EAE4] rounded-xl px-4 py-2.5 shadow-sm"
              >
                <div className="w-8 h-8 rounded-lg bg-[#EEF4EF] text-[#14532D] flex items-center justify-center shrink-0">
                  <Recycle className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#17231C]">Waste Reduced</div>
                  <div className="text-[11px] text-[#526059]">Segregation & bin tracking</div>
                </div>
              </motion.div>

              <motion.div
                animate={{ y: [0, 5, 0] }}
                transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut', delay: 1.1 }}
                className="hidden sm:flex items-center gap-3 absolute bottom-6 right-5 bg-white/90 backdrop-blur-md border border-[#E3EAE4] rounded-xl px-4 py-2.5 shadow-sm"
              >
                <div className="w-8 h-8 rounded-lg bg-[#EEF4EF] text-[#14532D] flex items-center justify-center shrink-0">
                  <Sprout className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#17231C]">Green Initiatives</div>
                  <div className="text-[11px] text-[#526059]">Campus-wide stewardship</div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Live Verified Platform Metrics Strip */}
      <section id="campus-stats" className="border-y border-[#E3EAE4] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
            <h2 className="text-sm font-semibold text-[#17231C]">Verified Campus Activity</h2>
            <p className="text-xs text-[#526059]">
              Live figures sourced directly from Cloud Firestore report records.
            </p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <div className="text-3xl font-bold tracking-tight text-[#14532D] tabular-nums">
                <AnimatedCounter value={stats?.totalReports ?? 0} />
              </div>
              <div className="text-sm text-[#526059] mt-1">Total Issues Reported</div>
            </div>
            <div>
              <div className="text-3xl font-bold tracking-tight text-[#17231C] tabular-nums">
                <AnimatedCounter value={stats?.pendingReports ?? 0} />
              </div>
              <div className="text-sm text-[#526059] mt-1">Currently Pending</div>
            </div>
            <div>
              <div className="text-3xl font-bold tracking-tight text-[#17231C] tabular-nums">
                <AnimatedCounter value={stats?.inProgressReports ?? 0} />
              </div>
              <div className="text-sm text-[#526059] mt-1">In Progress</div>
            </div>
            <div>
              <div className="text-3xl font-bold tracking-tight text-[#10B981] tabular-nums">
                <AnimatedCounter value={resolutionRate} suffix="%" />
              </div>
              <div className="text-sm text-[#526059] mt-1">Verified Resolution Rate</div>
            </div>
          </div>
        </div>
      </section>

      {/* Our Mission */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6 rounded-2xl overflow-hidden border border-[#E3EAE4] bg-white aspect-[16/10]"
          >
            <ResilientImage
              src={ASSETS.missionAerial}
              alt="Aerial view of a green university quad with solar pergolas and tree-lined walkways"
              className="w-full h-full object-cover"
              fallbackTitle="Sustainable Campus Quad"
            />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="lg:col-span-6 space-y-5"
          >
            <div className="text-xs font-semibold text-[#14532D]">Our Mission</div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#17231C]">
              Turn everyday campus observations into timely environmental action.
            </h2>
            <p className="text-base text-[#526059] leading-relaxed">
              Educational institutions operate like small cities — hosting thousands of students,
              laboratories, dining halls, and green grounds every day. Small leaks, lights left on
              overnight, and unsegregated waste go unnoticed without a transparent reporting loop.
            </p>
            <p className="text-base text-[#526059] leading-relaxed">
              Green Campus connects students directly with facilities operations in a single shared
              workspace so every environmental concern is logged, prioritized, tracked, and closed
              with accountability.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Platform Features (Asymmetric Bento Grid) */}
      <section id="features" className="border-y border-[#E3EAE4] bg-white py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12 space-y-3">
            <div className="text-xs font-semibold text-[#14532D]">Platform Features</div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#17231C]">
              Built for transparent campus sustainability operations.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {FEATURE_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.num}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, delay: idx * 0.06 }}
                  whileHover={{ y: -2 }}
                  className={`${item.span} bg-[#F8FAF7] border border-[#E3EAE4] rounded-2xl p-7 flex flex-col justify-between transition-colors hover:border-[#CBD7CE]`}
                >
                  <div className="flex items-start justify-between gap-4 mb-8">
                    <span className="font-mono text-xs font-semibold text-[#14532D]">{item.num}.</span>
                    <div className="w-10 h-10 rounded-xl bg-white border border-[#E3EAE4] text-[#14532D] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-semibold text-[#17231C]">{item.title}</h3>
                    <p className="text-sm text-[#526059] leading-relaxed max-w-xl">{item.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="max-w-2xl mb-14 space-y-3">
          <div className="text-xs font-semibold text-[#14532D]">How It Works</div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#17231C]">
            Report → Track → Resolve → Improve
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {WORKFLOW_STEPS.map((item, idx) => (
            <motion.div
              key={item.step}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, delay: idx * 0.06 }}
              className="border-t border-[#CBD7CE] pt-5 space-y-2.5"
            >
              <span className="font-mono text-xs font-semibold text-[#14532D]">{item.step}</span>
              <h3 className="text-lg font-semibold text-[#17231C]">{item.title}</h3>
              <p className="text-sm text-[#526059] leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Sustainability Impact & Tips preview */}
      <section id="sustainability" className="border-y border-[#E3EAE4] bg-white py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs font-semibold text-[#14532D]">Sustainability Impact</div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#17231C]">
                Measured through real participation, not assumptions.
              </h2>
              <p className="text-base text-[#526059] leading-relaxed">
                Green Campus tracks verified issue counts and resolution status directly from the
                database. No fabricated savings numbers — every metric reflects real campus action.
              </p>
            </div>
            <a
              href="#suggestions"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#14532D] hover:underline whitespace-nowrap shrink-0"
            >
              View reduction suggestions
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {(tips.length > 0
              ? tips
              : [
                  {
                    tipId: 'preview-1',
                    category: 'Save Water',
                    title: 'Report leaking taps early',
                    description: 'Promptly logging dripping faucets helps facilities address potable water waste across residences and restrooms.',
                  },
                  {
                    tipId: 'preview-2',
                    category: 'Save Electricity',
                    title: 'Power down idle classrooms',
                    description: 'Turn off lights, fans, and projectors when leaving study rooms or lecture halls to reduce unnecessary load.',
                  },
                  {
                    tipId: 'preview-3',
                    category: 'Waste Management',
                    title: 'Separate recyclables cleanly',
                    description: 'Use timber courtyard sorting stations properly to keep dry recyclables free from organic contamination.',
                  },
                ]
            ).map((tip) => (
              <div
                key={tip.tipId}
                className="bg-[#F8FAF7] border border-[#E3EAE4] rounded-2xl p-6 space-y-3"
              >
                <div className="flex items-center justify-between text-xs text-[#526059]">
                  <span className="font-medium text-[#14532D]">{tip.category}</span>
                  <Lightbulb className="w-4 h-4 text-[#10B981]" />
                </div>
                <h3 className="text-base font-semibold text-[#17231C]">{tip.title}</h3>
                <p className="text-sm text-[#526059] leading-relaxed">{tip.description}</p>
              </div>
            ))}
          </div>

          {/* Full interactive wastage & pollution reduction suggestions guide */}
          <div className="pt-8 border-t border-[#E3EAE4]">
            <ReductionSuggestionsSection
              id="suggestions"
              heading="Suggestions to Reduce Wastage & Pollution"
              subheading="Practical steps for LBRCE campus covering water wastage, electricity loss, construction pollution, environmental pollution, and noise, plastic, e-waste, and light pollution."
            />
          </div>

          {/* Relevant UN SDGs */}
          <div className="pt-8 border-t border-[#E3EAE4]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#17231C] mb-6">
              <TrendingUp className="w-4 h-4 text-[#14532D]" />
              <span>Aligned with UN Sustainable Development Goals</span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {SDGS.map((sdg) => {
                const Icon = sdg.icon;
                return (
                  <div
                    key={sdg.num}
                    className="border border-[#E3EAE4] rounded-xl p-4 bg-white space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-[#14532D]">
                        {sdg.num}
                      </span>
                      <Icon className="w-4 h-4 text-[#526059]" />
                    </div>
                    <h3 className="text-sm font-semibold text-[#17231C] leading-snug">
                      {sdg.title}
                    </h3>
                    <p className="text-xs text-[#526059] leading-relaxed">{sdg.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="bg-[#14532D] rounded-3xl p-10 sm:p-14 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Ready to make your campus measurably greener?
            </h2>
            <p className="text-base text-white/80 leading-relaxed">
              Sign up as a student to report issues and track resolutions, or log in to the
              administrator console to oversee campus sustainability operations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/auth?mode=register&role=student"
              className="px-6 py-3 text-sm font-semibold bg-[#A3E635] text-[#14532D] rounded-lg hover:bg-[#bef264] transition-colors whitespace-nowrap"
            >
              Create Student Account
            </Link>
            <Link
              to="/auth?mode=admin"
              className="px-6 py-3 text-sm font-semibold text-white border border-white/30 rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              Admin Login
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E3EAE4] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
          <div className="space-y-3">
            <BrandMark className="text-xl" />
            <p className="text-[#526059] leading-relaxed">
              Smart Campus Sustainability Management System. Small Actions. Greener Tomorrow.
            </p>
          </div>
          <div className="space-y-2.5">
            <div className="font-semibold text-[#17231C]">Navigation</div>
            <ul className="space-y-1.5 text-[#526059]">
              <li><a href="#home" className="hover:text-[#14532D]">Home</a></li>
              <li><a href="#features" className="hover:text-[#14532D]">Features</a></li>
              <li><a href="#how-it-works" className="hover:text-[#14532D]">How It Works</a></li>
              <li><a href="#sustainability" className="hover:text-[#14532D]">Sustainability</a></li>
            </ul>
          </div>
          <div className="space-y-2.5">
            <div className="font-semibold text-[#17231C]">Portals</div>
            <ul className="space-y-1.5 text-[#526059]">
              <li><Link to="/auth?mode=register&role=student" className="hover:text-[#14532D]">Student Registration</Link></li>
              <li><Link to="/auth?mode=login" className="hover:text-[#14532D]">Student Login</Link></li>
              <li><Link to="/auth?mode=worker" className="hover:text-[#14532D]">Worker Login</Link></li>
              <li><Link to="/auth?mode=admin" className="hover:text-[#14532D]">Admin Login</Link></li>
            </ul>
          </div>
          <div className="space-y-2.5">
            <div className="font-semibold text-[#17231C]">Sustainability Office</div>
            <p className="text-[#526059] leading-relaxed">
              Campus Facilities & Green Initiatives Desk
              <br />
              sustainability@campus.edu
            </p>
          </div>
        </div>
        <div className="border-t border-[#E3EAE4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#526059]">
            <span className="inline-flex items-center gap-1.5">
              <Leaf className="w-3.5 h-3.5 text-[#14532D]" />
              © {new Date().getFullYear()} Green Campus. All rights reserved.
            </span>
            <span>Built for verified institutional sustainability reporting.</span>
          </div>
        </div>
      </footer>
      <QuickSearchPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        items={searchItems}
        scopeLabel="LBRCE Green Campus"
        placeholder="Search problem status, rankings, reduction suggestions, LBRCE places..."
        quickFilters={['Quick Access', 'Suggestions & Tips', 'LBRCE Places']}
      />
    </div>
  );
};
