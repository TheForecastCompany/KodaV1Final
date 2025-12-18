import React, { useEffect, useState } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042'];

export default function DashboardPage() {
  const { language } = useLanguage();
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalGigs: 0,
    pendingReports: 0,
    totalBookings: 0,
    totalApplications: 0,
    totalPayments: 0,
    totalInvoices: 0,
    totalRevenue: 0,
    bannedUsers: 0,
    analyticsEvents: 0,
    gigsByStatus: [],
    userRolesDistribution: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        // Fetch all counts in parallel
        const [
          { count: usersCount },
          { count: gigsCount },
          { count: reportsCount },
          { count: bookingsCount },
          { count: applicationsCount },
          { count: paymentsCount },
          { count: invoicesCount },
          { count: analyticsEventsCount },
        ] = await Promise.all([
          supabase.from('profiles').select('id', { count: 'exact', head: true }),
          supabase.from('gigs').select('id', { count: 'exact', head: true }),
          supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
          supabase.from('bookings').select('id', { count: 'exact', head: true }),
          supabase.from('applications').select('id', { count: 'exact', head: true }),
          supabase.from('payments').select('id', { count: 'exact', head: true }),
          supabase.from('invoices').select('id', { count: 'exact', head: true }),
          supabase.from('analytics_events').select('id', { count: 'exact', head: true }),
        ]);

        // Fetch gigs raw data to aggregate status
        const { data: gigsRaw, error: gigsRawError } = await supabase
          .from('gigs')
          .select('status, id');

        const gigsByStatus = gigsRawError
          ? []
          : gigsRaw.reduce((acc, gig) => {
              const index = acc.findIndex(item => item.status === gig.status);
              if (index === -1) {
                acc.push({ status: gig.status || 'unknown', count: 1 });
              } else {
                acc[index].count += 1;
              }
              return acc;
            }, []);

        // Fetch user roles distribution
        const { data: profilesRaw, error: profilesError } = await supabase
          .from('profiles')
          .select('role, is_banned');

        const rolesDistribution = profilesError
          ? []
          : profilesRaw.reduce((acc, profile) => {
              const role = profile.role || 'unknown';
              const index = acc.findIndex(item => item.role === role);
              if (index === -1) {
                acc.push({ role, count: 1 });
              } else {
                acc[index].count += 1;
              }
              return acc;
            }, []);

        // Calculate total revenue from payments
        const { data: paymentsData } = await supabase
          .from('payments')
          .select('amount, currency, status')
          .eq('status', 'paid');

        const totalRevenue = paymentsData?.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0) || 0;

        // Count banned users
        const bannedUsersCount = profilesRaw?.filter(p => p.is_banned).length || 0;

        setStats({
          totalUsers: usersCount || 0,
          totalGigs: gigsCount || 0,
          pendingReports: reportsCount || 0,
          totalBookings: bookingsCount || 0,
          totalApplications: applicationsCount || 0,
          totalPayments: paymentsCount || 0,
          totalInvoices: invoicesCount || 0,
          totalRevenue: totalRevenue,
          bannedUsers: bannedUsersCount,
          analyticsEvents: analyticsEventsCount || 0,
          gigsByStatus,
          userRolesDistribution: rolesDistribution,
        });
      } catch (error) {
        console.error('Error fetching dashboard stats:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchStats();
  }, [language]);

  if (loading) return <p>{t(language, 'admin.loadingDashboard')}</p>;

  // Helper to find max count for scaling bars
  const maxGigCount = Math.max(...stats.gigsByStatus.map(x => x.count), 1);
  const maxRoleCount = Math.max(...stats.userRolesDistribution.map(x => x.count), 1);

  return (
    <div style={{ padding: 20, fontFamily: 'var(--appearance-font-family)' }}>
      <h1>{t(language, 'admin.adminDashboard')}</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20, marginBottom: 30 }}>
        <Card title={t(language, 'admin.totalUsers')} value={stats.totalUsers} color="#2196f3" />
        <Card title={t(language, 'admin.totalGigs')} value={stats.totalGigs} color="#4caf50" />
        <Card title={t(language, 'admin.pendingReports')} value={stats.pendingReports} color="#ff9800" />
        <Card title={t(language, 'admin.totalBookings')} value={stats.totalBookings} color="#9c27b0" />
        <Card title={t(language, 'admin.totalApplications')} value={stats.totalApplications} color="#00bcd4" />
        <Card title={t(language, 'admin.totalPayments')} value={stats.totalPayments} color="#4caf50" />
        <Card title={t(language, 'admin.totalRevenue')} value={`$${stats.totalRevenue.toLocaleString()}`} color="#4caf50" />
        <Card title={t(language, 'admin.bannedUsers')} value={stats.bannedUsers} color="#f44336" />
        <Card title={t(language, 'admin.analyticsEvents')} value={stats.analyticsEvents} color="#607d8b" />
      </div>

      <div style={{ display: 'flex', gap: 50, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 350px' }}>
          <h3>{t(language, 'admin.gigsByStatus')}</h3>
          {stats.gigsByStatus.length === 0 ? (
            <p>{t(language, 'admin.noData')}</p>
          ) : (
            stats.gigsByStatus.map(({ status, count }, i) => (
              <BarRow
                key={status}
                label={status}
                value={count}
                maxValue={maxGigCount}
                color={COLORS[i % COLORS.length]}
              />
            ))
          )}
        </div>

        <div style={{ flex: '1 1 350px' }}>
          <h3>{t(language, 'admin.userRolesDistribution')}</h3>
          {stats.userRolesDistribution.length === 0 ? (
            <p>{t(language, 'admin.noData')}</p>
          ) : (
            stats.userRolesDistribution.map(({ role, count }, i) => (
              <BarRow
                key={role}
                label={role}
                value={count}
                maxValue={maxRoleCount}
                color={COLORS[i % COLORS.length]}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function Card({ title, value, color = '#2196f3' }) {
  return (
    <div
      style={{
        padding: '1.5rem',
        border: `2px solid ${color}`,
        borderRadius: 12,
        textAlign: 'center',
        boxShadow: `0 4px 12px ${color}33`,
        background: 'var(--bg-elevated, white)',
        transition: 'transform 0.2s ease, box-shadow 0.2s ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-4px)';
        e.currentTarget.style.boxShadow = `0 8px 20px ${color}44`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = `0 4px 12px ${color}33`;
      }}
    >
      <h2 style={{ margin: 0, fontSize: '2rem', fontWeight: 'bold', color }}>{value}</h2>
      <p style={{ margin: '0.5rem 0 0 0', color: 'var(--text-secondary, #666)', fontSize: '0.9rem' }}>{title}</p>
    </div>
  );
}

function BarRow({ label, value, maxValue, color }) {
  const percent = (value / maxValue) * 100;
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ marginBottom: 2 }}><strong>{label} ({value})</strong></div>
      <div
        style={{
          background: '#eee',
          height: 20,
          borderRadius: 4,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${percent}%`,
            background: color,
            height: '100%',
            transition: 'width 0.5s ease',
          }}
        />
      </div>
    </div>
  );
}
