import React, { useEffect, useState } from 'react';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';

const COLORS = ['#4caf50', '#2196f3', '#ff9800', '#e91e63'];

export default function FinancialsPage() {
  const { language } = useLanguage();
  const [financials, setFinancials] = useState({
    totalRevenue: 0,
    totalExpenses: 0,
    totalInvoiced: 0,
    paidInvoices: 0,
    netProfit: 0,
    revenueByMonth: [], // [{ month: 'Jan', amount: 1000 }, ...]
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchFinancials() {
      try {
        // Fetch payments (revenue)
        const { data: paymentsData, error: paymentsError } = await supabase
          .from('payments')
          .select('amount, currency, status, created_at')
          .eq('status', 'paid')
          .order('created_at', { ascending: true });

        if (paymentsError) throw paymentsError;

        // Fetch expenses
        const { data: expensesData, error: expensesError } = await supabase
          .from('expenses')
          .select('amount, currency, date_incurred')
          .order('date_incurred', { ascending: true });

        if (expensesError) throw expensesError;

        // Fetch invoices
        const { data: invoicesData, error: invoicesError } = await supabase
          .from('invoices')
          .select('amount, currency, status, issued_at')
          .order('issued_at', { ascending: true });

        if (invoicesError) throw invoicesError;

        // Calculate totals
        const totalRevenue = (paymentsData || []).reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);
        const totalExpenses = (expensesData || []).reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);
        const totalInvoiced = (invoicesData || []).reduce((sum, i) => sum + (parseFloat(i.amount) || 0), 0);
        const paidInvoices = (invoicesData || []).filter(i => i.status === 'paid').reduce((sum, i) => sum + (parseFloat(i.amount) || 0), 0);
        
        const netProfit = totalRevenue - totalExpenses;

        // Group by month
        const revenueByMonthMap = {};
        (paymentsData || []).forEach(payment => {
          const date = new Date(payment.created_at);
          const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          const monthName = date.toLocaleString('default', { month: 'short', year: 'numeric' });
          if (!revenueByMonthMap[monthKey]) {
            revenueByMonthMap[monthKey] = { month: monthName, amount: 0 };
          }
          revenueByMonthMap[monthKey].amount += parseFloat(payment.amount) || 0;
        });

        const revenueByMonth = Object.values(revenueByMonthMap).sort((a, b) => {
          return new Date(a.month) - new Date(b.month);
        });

        setFinancials({
          totalRevenue,
          totalExpenses,
          totalInvoiced,
          paidInvoices,
          netProfit,
          revenueByMonth,
        });
      } catch (error) {
        console.error('Error fetching financials:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchFinancials();
  }, []);

  if (loading) return <p>{t(language, 'admin.loadingFinancial')}</p>;

  const maxRevenue = Math.max(...financials.revenueByMonth.map(d => d.amount), 1);

  return (
    <div style={{ padding: 20, fontFamily: 'var(--appearance-font-family)' }}>
      <h1>{t(language, 'admin.financialOverview')}</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20, marginBottom: 30 }}>
        <Card title={t(language, 'admin.totalRevenue')} value={`$${financials.totalRevenue.toLocaleString()}`} color="#4caf50" />
        <Card title={t(language, 'admin.totalExpenses')} value={`$${financials.totalExpenses.toLocaleString()}`} color="#f44336" />
        <Card title={t(language, 'admin.totalInvoiced')} value={`$${financials.totalInvoiced.toLocaleString()}`} color="#2196f3" />
        <Card title={t(language, 'admin.paidInvoices')} value={`$${financials.paidInvoices.toLocaleString()}`} color="#4caf50" />
        <Card title={t(language, 'admin.netProfit')} value={`$${financials.netProfit.toLocaleString()}`} color={financials.netProfit >= 0 ? '#2196f3' : '#e91e63'} />
      </div>

      <div style={{ maxWidth: 600 }}>
        <h3>{t(language, 'admin.revenueByMonth')}</h3>
        {financials.revenueByMonth.length === 0 ? (
          <p>{t(language, 'admin.noRevenueData')}</p>
        ) : (
          financials.revenueByMonth.map(({ month, amount }, i) => {
            const percent = (amount / maxRevenue) * 100;
            const color = COLORS[i % COLORS.length];
            return (
              <div key={month} style={{ marginBottom: 8 }}>
                <div style={{ marginBottom: 2 }}>
                  <strong>{month}: ${amount.toLocaleString()}</strong>
                </div>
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
          })
        )}
      </div>
    </div>
  );
}

function Card({ title, value, color }) {
  return (
    <div
      style={{
        padding: '1rem 1.5rem',
        border: `2px solid ${color}`,
        borderRadius: 8,
        width: 180,
        textAlign: 'center',
        boxShadow: '1px 1px 5px #ddd',
        color,
      }}
    >
      <h2 style={{ margin: 0 }}>{value}</h2>
      <p style={{ margin: 0 }}>{title}</p>
    </div>
  );
}
