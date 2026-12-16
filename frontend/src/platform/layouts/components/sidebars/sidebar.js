import {
  LayoutDashboard, Briefcase, Calendar, FileText, MessageSquare,
  Receipt, Wallet, Landmark, CreditCard, Award, Star,
  GraduationCap, BookOpen, ListChecks, Sparkles, FileSearch,
  FileSignature, ScrollText, List, Plus, Upload,
  MessageCirclePlus, FilePlus, Send, History,
  ClipboardList, ShieldCheck, Bookmark, HelpCircle, PiggyBank,
  Users, Shield, KeyRound, Wand2, Settings, ToggleLeft, IdCard,
  Bell, Activity, PlayCircle, TrendingUp, Sliders, Mic2, User, Search, Mail,
  Scale, CalendarPlus, Banknote, Layers, Languages, Filter, Timer, Settings2, Ticket
} from 'lucide-react';

// ★ 1. CENTRALIZED ROLE CONFIG
const ROLE = {
  ADMIN: 'admin',
  LAWYER: 'lawyer',
  CUSTOMER: 'customer',
  SUPPORT: 'support',
  MODERATOR: 'moderator',
};

export const masterSidebar = [
  {
    id: 'Overview',
    items: [
      { to: '/app/admin/dashboard', label: 'Admin Dashboard', icon: LayoutDashboard, roles: [ROLE.ADMIN] },
      { to: '/app/lawyer/dashboard', label: 'Lawyer Dashboard', icon: LayoutDashboard, roles: [ROLE.LAWYER] },
      { to: '/app/customer/dashboard', label: 'Client Dashboard', icon: LayoutDashboard, roles: [ROLE.CUSTOMER] },
      { to: '/app/support/dashboard', label: 'Support Dashboard', icon: LayoutDashboard, roles: [ROLE.SUPPORT] },
      { to: '/app/moderator/dashboard', label: 'Moderator Dashboard', icon: LayoutDashboard, roles: [ROLE.MODERATOR] },
    ],
  },
  {
    id: 'Practice & Legal Work',
    items: [
      {
        label: 'Cases', icon: Briefcase, permission: 'case.read',
        children: [
          { to: '/app/cases', label: 'All cases', icon: List },
          { to: '/app/cases/new', label: 'New case', icon: Plus, permission: 'case.create' },
        ],
      },
      {
        label: 'Appointments', icon: Calendar, permission: 'appointment.read',
        children: [
          { to: '/app/appointments', label: 'All appointments', icon: List },
          { to: '/app/lawyer/availability', label: 'My availability', icon: CalendarPlus, roles: [ROLE.LAWYER], permission: 'appointment.create' },
          { to: '/app/appointments/book', label: 'Book new', icon: CalendarPlus, roles: [ROLE.CUSTOMER], permission: 'appointment.create' },
        ],
      },
      {
        label: 'Consultations', icon: MessageSquare, permission: 'consultation.read',
        children: [
          { to: '/app/consultations', label: 'All consultations', icon: List },
          { to: '/app/consultations/new', label: 'Request', icon: MessageCirclePlus, permission: 'consultation.create', roles: [ROLE.CUSTOMER] },
        ],
      },
      {
        label: 'Documents', icon: FileText, permission: 'document.read',
        children: [
          { to: '/app/documents', label: 'All documents', icon: List },
          { to: '/app/documents/upload', label: 'Upload', icon: Upload, roles: [ROLE.CUSTOMER], permission: 'document.create' },
        ],
      },
      { to: '/app/legal-library', label: 'Legal Library', icon: BookOpen },
    ],
  },
  {
    id: 'Money & Finance',
    roles: [ROLE.CUSTOMER, ROLE.LAWYER, ROLE.ADMIN],
    items: [
      {
        label: 'Wallet & Escrow', icon: Wallet,
        children: [
          { to: '/app/wallet', label: 'My Wallet & Custody', icon: Wallet },
          { to: '/app/wallet/transactions', label: 'Double-Entry Ledger', icon: History },
          { to: '/app/wallet/topup', label: 'Top up Wallet', icon: Landmark, roles: [ROLE.CUSTOMER] },
          { to: '/app/wallet/transfer', label: 'Transfer Funds', icon: Send, roles: [ROLE.CUSTOMER, ROLE.LAWYER] },
          { to: '/app/admin/wallets', label: 'All User Wallets', icon: Users, roles: [ROLE.ADMIN] },
          { to: '/app/admin/treasury', label: 'Treasury & Escrow', icon: Scale, roles: [ROLE.ADMIN] },
        ],
      },
      {
        label: 'Invoices', icon: Receipt, permission: 'invoice.read',
        children: [
          { to: '/app/invoices', label: 'All invoices', icon: List },
          { to: '/app/invoices/new', label: 'Create Invoice', icon: FilePlus, roles: [ROLE.LAWYER, ROLE.ADMIN], permission: 'invoice.create' },
        ],
      },
      {
        label: 'Withdrawals', icon: Banknote, roles: [ROLE.LAWYER, ROLE.ADMIN],
        children: [
          { to: '/app/withdrawals', label: 'All withdrawals', icon: List },
          { to: '/app/withdrawals/new', label: 'Request Payout', icon: Send, roles: [ROLE.LAWYER], permission: 'withdrawal.create' },
        ],
      },
      {
        label: 'Payments & Refunds', icon: CreditCard, roles: [ROLE.CUSTOMER, ROLE.LAWYER, ROLE.ADMIN],
        children: [
          { to: '/app/payments', label: 'Payment & Refund History', icon: List },
        ],
      },
    ],
  },
  {
    id: 'Growth & Engagement',
    roles: [ROLE.LAWYER, ROLE.CUSTOMER],
    items: [
      {
        label: 'Service Offerings', icon: ListChecks,
        children: [
          { to: '/app/service-offerings', label: 'Browse Offerings', icon: Scale },
          { to: '/app/service-offerings/requests/me', label: 'My Requests', icon: ClipboardList, roles: [ROLE.CUSTOMER] },
          { to: '/app/service-offerings/new', label: 'Create Offering', icon: Plus, roles: [ROLE.LAWYER], permission: 'service_offering.create' },
          { to: '/app/service-offerings/requests', label: 'Client Requests', icon: Users, roles: [ROLE.LAWYER] },
        ],
      },
      {
        label: 'Loyalty', icon: Award,
        children: [
          { to: '/app/loyalty', label: 'Overview', icon: PiggyBank },
          { to: '/app/loyalty/history', label: 'History', icon: History },
          { to: '/app/loyalty/tiers', label: 'Tiers', icon: Award },
        ],
      },
      {
        label: 'Ratings', icon: Star,
        children: [
          { to: '/app/ratings', label: 'My ratings', icon: List, roles: [ROLE.LAWYER] },
        ],
      },
      {
        label: 'Credentials', icon: BookOpen, roles: [ROLE.LAWYER],
        children: [
          { to: '/app/credentials', label: 'My credentials', icon: BookOpen, roles: [ROLE.LAWYER] },
          { to: '/app/kyc', label: 'KYC verification', icon: ShieldCheck, roles: [ROLE.LAWYER] },
        ],
      },
      {
        label: 'Events', icon: Calendar,
        children: [
          { to: '/app/events', label: 'Discover Events', icon: Search },
          { to: '/app/events/new', label: 'Host Event', icon: Plus, roles: [ROLE.LAWYER], permission: 'event.create' },
          { to: '/app/lawyer/events', label: 'Manage My Events', icon: Layers, roles: [ROLE.LAWYER] },
          { to: '/app/events/registrations/me', label: 'My Tickets', icon: Ticket, roles: [ROLE.CUSTOMER] },
          // { to: '/app/events/certificates/me', label: 'My Certificates', icon: Award, roles: [ROLE.CUSTOMER] },
        ],
      },
      
      //  Properly structured as a menu item
      {
        label: 'Media & Podcasts', icon: PlayCircle,
        children: [
          { to: '/app/media', label: 'Media Hub', icon: PlayCircle },
          { to: '/app/media/podcasts', label: 'Podcasts', icon: Mic2 },
          { to: '/app/media/studio', label: 'Creator Studio', icon: LayoutDashboard, roles: [ROLE.LAWYER] },
          { to: '/app/media/bookmarks', label: 'Bookmarks', icon: Bookmark, roles: [ROLE.CUSTOMER] },
          // { to: '/app/media/playlists', label: 'My Playlists', icon: ListMusic, roles: [ROLE.CUSTOMER] },
        ],
      },

      

      {
        label: 'Courses', icon: GraduationCap,
        children: [
          { to: '/app/courses', label: 'Browse', icon: List },
          { to: '/app/courses/new', label: 'Create', icon: Plus, roles: [ROLE.LAWYER, ROLE.ADMIN], permission: 'course.create' },
          { to: '/app/courses/enrollments/me', label: 'My enrollments', icon: ClipboardList },
          { to: '/app/courses/certificates/me', label: 'My certificates', icon: ShieldCheck },
        ],
      },
    ],
  },
  {
    id: 'Admin Console',
    roles: [ROLE.ADMIN],
    items: [
      {
        label: 'User Management', icon: Users, permission: 'user.read',
        children: [
          { to: '/app/admin/users', label: 'All users', icon: List },
          { to: '/app/admin/lawyer-verification', label: 'Lawyer verification', icon: Users },
        ],
      },
      { to: '/app/admin/contact-messages', label: 'Contact messages', icon: Mail, roles: [ROLE.ADMIN] },
      {
        label: 'RBAC & Roles', icon: Shield, permission: 'role.read',
        children: [
          { to: '/app/admin/roles', label: 'Roles', icon: Shield },
          { to: '/app/admin/permissions', label: 'Permissions', icon: KeyRound },
          { to: '/app/admin/rbac-builder', label: 'RBAC Builder', icon: Wand2, permission: 'role.create' },
        ],
      },
      {
        label: 'Loyalty Management', icon: Award, to: '/app/admin/loyalty-tiers', 
      },
      {
        label: 'Settings', icon: Settings, permission: 'setting.read',
        children: [
          { to: '/app/admin/settings', label: 'General', icon: Sliders },
          { to: '/app/admin/payment-toggle', label: 'Payment Toggle', icon: ToggleLeft },
        ],
      },
      {
        label: 'Verification', icon: ShieldCheck,
        children: [
          { to: '/app/admin/kyc', label: 'KYC queue', icon: IdCard, permission: 'kyc.read' },
          { to: '/app/credentials/queue', label: 'Credentials', icon: ShieldCheck, permission: 'credential.verify' },
        ],
      },
      {
        label: 'Audit & System', icon: Activity, permission: 'audit.read',
        children: [
          { to: '/app/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
          { to: '/app/admin/notifications', label: 'Notifications', icon: Bell },
          { to: '/app/admin/notifications/templates', label: 'Notification Templates', icon: Bell, permission: 'setting.read' }
        ],
      },
      {
        label: 'AI Administration', icon: Settings2,
        children: [
          { to: '/app/admin/ai', label: 'AI Status', icon: Sparkles },
          { to: '/app/admin/ai/query-logs', label: 'AI Logs', icon: FileSearch },
          { to: '/app/admin/ai-modules', label: 'AI Module Configs', icon: Settings2 },  
        ]
      },
      { to: '/app/admin/legal-library/stats', label: 'Library Analytics', icon: TrendingUp, roles: [ROLE.ADMIN] },
      {
        label: 'Wallet Management', icon: Wallet, permission: 'wallet.read',
        children: [
          { to: '/app/admin/wallets', label: 'All Wallets', icon: List },
        ],
      },
    ],
  },
  {
    id: 'Management Reports',
    items: [
      { to: '/app/reports', label: 'System reports', icon: TrendingUp, permission: 'report.read', permissionRoles: [ROLE.ADMIN] },
    ],
  },
  {
    id: 'AI Workspace',
    roles: [ROLE.LAWYER, ROLE.CUSTOMER],
    items: [
      {
        label: 'AI Tools', icon: Sparkles,
        children: [
          { to: '/app/ai', label: 'AI Workspace', icon: Sparkles, permission: 'ai.read' },
          { to: '/app/ai/ask', label: 'Ask AI', icon: HelpCircle, permission: 'ai.ask' },
          { to: '/app/ai/analyses', label: 'Document Analyses', icon: FileSearch, permission: 'ai.analyze', moduleKey: 'doc_analysis' },
          { to: '/app/ai/research', label: 'Research Law', icon: BookOpen, permission: 'ai.read' },
          { to: '/app/ai/translate', label: 'Translate', icon: Languages, permission: 'ai.read' },
          { to: '/app/ai/drafts', label: 'Drafts', icon: FileSignature, roles: [ROLE.LAWYER], permission: 'ai.draft' },
          { to: '/app/ai/intake/dashboard', label: 'Screening', icon: Filter, roles: [ROLE.LAWYER], permission: 'ai.verify' },
          { to: '/app/ai/cases', label: 'Case Summaries', icon: Timer, roles: [ROLE.LAWYER], permission: 'ai.analyze' },
        ],
      },
    ],
  },
  {
    id: 'Support & Moderation',
    roles: [ROLE.SUPPORT, ROLE.MODERATOR],
    items: [
      { to: '/app/support/kyc', label: 'KYC Review Queue', icon: IdCard, roles: [ROLE.SUPPORT] },
      { to: '/app/ratings/reports', label: 'Flagged Ratings', icon: Star, roles: [ROLE.SUPPORT, ROLE.MODERATOR] },
      { to: '/app/support/notifications', label: 'Support Alerts', icon: Bell, roles: [ROLE.SUPPORT] },
      { to: '/app/media', label: 'Media Moderation', icon: PlayCircle, roles: [ROLE.MODERATOR] },
      { to: '/app/courses', label: 'Course Review', icon: GraduationCap, roles: [ROLE.MODERATOR] },
    ],
  },
  {
    id: 'Account',
    items: [
      { to: '/app/settings/security', label: 'Security & MFA (2FA)', icon: ShieldCheck },
      { to: '/app/settings/password', label: 'Change Password', icon: KeyRound },
      { to: '/app/settings/notifications', label: 'Alert Settings', icon: Settings }, 
      { to: '/app/profile/customer', label: 'My profile', icon: User, roles: [ROLE.CUSTOMER] },
      { to: '/app/profile/lawyer', label: 'My profile', icon: User, roles: [ROLE.LAWYER] },
      { to: '/app/kyc', label: 'Verify identity', icon: ShieldCheck, roles: [ROLE.CUSTOMER] },
    ],
  },
];
