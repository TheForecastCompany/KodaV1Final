import React, { useEffect, useState } from 'react';
import supabase from '../../supabase';
import { useDateTimeFormat } from '../../utils/dateTimeFormat';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';

export default function TransactionsPage() {
  const { language } = useLanguage();
  const { formatDateTime } = useDateTimeFormat();
  const [payments, setPayments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [paymentPlans, setPaymentPlans] = useState([]);
  const [profilesMap, setProfilesMap] = useState({});
  const [gigsMap, setGigsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('payments');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError(null);

      try {
        // Fetch payments
        let { data: paymentsData, error: paymentsError } = await supabase
          .from('payments')
          .select('*')
          .order('created_at', { ascending: false });

        if (paymentsError) throw paymentsError;

        // Fetch invoices
        let { data: invoicesData, error: invoicesError } = await supabase
          .from('invoices')
          .select('*')
          .order('created_at', { ascending: false });

        if (invoicesError) throw invoicesError;

        // Fetch payment plans
        let { data: plansData, error: plansError } = await supabase
          .from('payment_plans')
          .select('*')
          .order('created_at', { ascending: false });

        if (plansError) throw plansError;

        setPayments(paymentsData || []);
        setInvoices(invoicesData || []);
        setPaymentPlans(plansData || []);

        // Extract unique IDs for related data
        const allPaymentIds = [...new Set([
          ...(paymentsData || []).map(p => p.payer_id),
          ...(paymentsData || []).map(p => p.payee_id),
          ...(invoicesData || []).map(i => i.musician_id),
          ...(invoicesData || []).map(i => i.venue_id),
          ...(plansData || []).map(p => p.musician_id),
          ...(plansData || []).map(p => p.venue_id),
        ])];
        const allGigIds = [...new Set([
          ...(paymentsData || []).map(p => p.gig_id),
          ...(invoicesData || []).map(i => i.gig_id),
          ...(plansData || []).map(p => p.gig_id),
        ])];

        // Fetch profiles
        if (allPaymentIds.length > 0) {
          let { data: profilesData, error: profilesError } = await supabase
            .from('profiles')
            .select('id, name, email')
            .in('id', allPaymentIds);

          if (profilesError) throw profilesError;

          const profilesById = {};
          (profilesData || []).forEach(p => {
            profilesById[p.id] = p;
          });
          setProfilesMap(profilesById);
        }

        // Fetch gigs
        if (allGigIds.length > 0) {
          let { data: gigsData, error: gigsError } = await supabase
            .from('gigs')
            .select('id, title')
            .in('id', allGigIds);

          if (gigsError) throw gigsError;

          const gigsById = {};
          (gigsData || []).forEach(g => {
            gigsById[g.id] = g;
          });
          setGigsMap(gigsById);
        }

      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  const filteredPayments = statusFilter === 'all' 
    ? payments 
    : payments.filter(p => p.status === statusFilter);

  if (loading) return <p style={{ padding: '2rem', color: 'var(--text-primary)' }}>{t(language, 'admin.loading')}</p>;
  if (error) return <p style={{ padding: '2rem', color: '#f44336' }}>Error: {error}</p>;

  return (
    <div style={{ padding: '2rem', fontFamily: 'var(--appearance-font-family)', maxWidth: 1400, margin: '0 auto', color: 'var(--text-primary)' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>
        {t(language, 'admin.transactions')}
      </h1>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '2px solid var(--border-color)' }}>
        <button
          onClick={() => setActiveTab('payments')}
          style={{
            padding: '0.75rem 1.5rem',
            background: activeTab === 'payments' ? 'var(--brand-orange)' : 'transparent',
            color: activeTab === 'payments' ? 'white' : 'var(--text-primary)',
            border: 'none',
            borderBottom: activeTab === 'payments' ? '3px solid var(--brand-orange)' : '3px solid transparent',
            cursor: 'pointer',
            fontWeight: 'bold',
            transition: 'all 0.2s ease'
          }}
        >
          {t(language, 'admin.payments')} ({payments.length})
        </button>
        <button
          onClick={() => setActiveTab('invoices')}
          style={{
            padding: '0.75rem 1.5rem',
            background: activeTab === 'invoices' ? 'var(--brand-orange)' : 'transparent',
            color: activeTab === 'invoices' ? 'white' : 'var(--text-primary)',
            border: 'none',
            borderBottom: activeTab === 'invoices' ? '3px solid var(--brand-orange)' : '3px solid transparent',
            cursor: 'pointer',
            fontWeight: 'bold',
            transition: 'all 0.2s ease'
          }}
        >
          {t(language, 'admin.invoices')} ({invoices.length})
        </button>
        <button
          onClick={() => setActiveTab('paymentPlans')}
          style={{
            padding: '0.75rem 1.5rem',
            background: activeTab === 'paymentPlans' ? 'var(--brand-orange)' : 'transparent',
            color: activeTab === 'paymentPlans' ? 'white' : 'var(--text-primary)',
            border: 'none',
            borderBottom: activeTab === 'paymentPlans' ? '3px solid var(--brand-orange)' : '3px solid transparent',
            cursor: 'pointer',
            fontWeight: 'bold',
            transition: 'all 0.2s ease'
          }}
        >
          {t(language, 'admin.paymentPlans')} ({paymentPlans.length})
        </button>
      </div>

      {/* Payments Tab */}
      {activeTab === 'payments' && (
        <>
          <div style={{ marginBottom: '1rem', display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <label style={{ color: 'var(--text-primary)', fontWeight: 'bold' }}>
              {t(language, 'admin.filterByStatus')}:
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{
                padding: '0.5rem 1rem',
                border: '1px solid var(--border-color)',
                borderRadius: '6px',
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)'
              }}
            >
              <option value="all">{t(language, 'admin.all')}</option>
              <option value="pending">{t(language, 'admin.pending')}</option>
              <option value="paid">{t(language, 'admin.paid')}</option>
              <option value="failed">{t(language, 'admin.failed')}</option>
            </select>
          </div>

          <div style={{ overflowX: 'auto', background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '1000px' }}>
              <thead>
                <tr style={{ background: 'var(--bg-secondary)' }}>
                  <th style={thStyle}>{t(language, 'admin.gig')}</th>
                  <th style={thStyle}>{t(language, 'admin.payer')}</th>
                  <th style={thStyle}>{t(language, 'admin.payee')}</th>
                  <th style={thStyle}>{t(language, 'admin.amount')}</th>
                  <th style={thStyle}>{t(language, 'admin.currency')}</th>
                  <th style={thStyle}>{t(language, 'admin.status')}</th>
                  <th style={thStyle}>{t(language, 'admin.netAmount')}</th>
                  <th style={thStyle}>{t(language, 'admin.createdAt')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ ...tdStyle, textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                      {t(language, 'admin.noPayments')}
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map(payment => (
                    <tr key={payment.id} style={{ ...trStyle, background: payment.status === 'paid' ? 'rgba(76, 175, 80, 0.05)' : 'transparent' }}>
                      <td style={tdStyle}>{gigsMap[payment.gig_id]?.title || payment.gig_id.slice(0, 8)}</td>
                      <td style={tdStyle}>{profilesMap[payment.payer_id]?.name || profilesMap[payment.payer_id]?.email || payment.payer_id.slice(0, 8)}</td>
                      <td style={tdStyle}>{profilesMap[payment.payee_id]?.name || profilesMap[payment.payee_id]?.email || payment.payee_id.slice(0, 8)}</td>
                      <td style={tdStyle}>${parseFloat(payment.amount || 0).toLocaleString()}</td>
                      <td style={tdStyle}>{payment.currency?.toUpperCase() || 'USD'}</td>
                      <td style={tdStyle}>
                        <span style={{
                          padding: '0.25rem 0.75rem',
                          borderRadius: '12px',
                          fontSize: '0.75rem',
                          fontWeight: 'bold',
                          background: payment.status === 'paid' ? '#4caf50' : payment.status === 'pending' ? '#ff9800' : '#f44336',
                          color: 'white'
                        }}>
                          {payment.status}
                        </span>
                      </td>
                      <td style={tdStyle}>${parseFloat(payment.net_amount || payment.amount || 0).toLocaleString()}</td>
                      <td style={tdStyle}>{formatDateTime(payment.created_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Invoices Tab */}
      {activeTab === 'invoices' && (
        <div style={{ overflowX: 'auto', background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '1000px' }}>
            <thead>
              <tr style={{ background: 'var(--bg-secondary)' }}>
                <th style={thStyle}>{t(language, 'admin.invoiceNumber')}</th>
                <th style={thStyle}>{t(language, 'admin.gig')}</th>
                <th style={thStyle}>{t(language, 'admin.musician')}</th>
                <th style={thStyle}>{t(language, 'admin.venue')}</th>
                <th style={thStyle}>{t(language, 'admin.amount')}</th>
                <th style={thStyle}>{t(language, 'admin.status')}</th>
                <th style={thStyle}>{t(language, 'admin.dueDate')}</th>
                <th style={thStyle}>{t(language, 'admin.issuedAt')}</th>
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ ...tdStyle, textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                    {t(language, 'admin.noInvoices')}
                  </td>
                </tr>
              ) : (
                invoices.map(invoice => (
                  <tr key={invoice.id} style={trStyle}>
                    <td style={tdStyle}>{invoice.invoice_number}</td>
                    <td style={tdStyle}>{gigsMap[invoice.gig_id]?.title || invoice.gig_id.slice(0, 8)}</td>
                    <td style={tdStyle}>{profilesMap[invoice.musician_id]?.name || profilesMap[invoice.musician_id]?.email || invoice.musician_id.slice(0, 8)}</td>
                    <td style={tdStyle}>{profilesMap[invoice.venue_id]?.name || profilesMap[invoice.venue_id]?.email || invoice.venue_id.slice(0, 8)}</td>
                    <td style={tdStyle}>${parseFloat(invoice.amount || 0).toLocaleString()} {invoice.currency?.toUpperCase()}</td>
                    <td style={tdStyle}>
                      <span style={{
                        padding: '0.25rem 0.75rem',
                        borderRadius: '12px',
                        fontSize: '0.75rem',
                        fontWeight: 'bold',
                        background: invoice.status === 'paid' ? '#4caf50' : invoice.status === 'overdue' ? '#f44336' : '#ff9800',
                        color: 'white'
                      }}>
                        {invoice.status}
                      </span>
                    </td>
                    <td style={tdStyle}>{invoice.due_date ? formatDateTime(invoice.due_date) : '-'}</td>
                    <td style={tdStyle}>{formatDateTime(invoice.issued_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Payment Plans Tab */}
      {activeTab === 'paymentPlans' && (
        <div style={{ overflowX: 'auto', background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '1000px' }}>
            <thead>
              <tr style={{ background: 'var(--bg-secondary)' }}>
                <th style={thStyle}>{t(language, 'admin.gig')}</th>
                <th style={thStyle}>{t(language, 'admin.musician')}</th>
                <th style={thStyle}>{t(language, 'admin.venue')}</th>
                <th style={thStyle}>{t(language, 'admin.totalAmount')}</th>
                <th style={thStyle}>{t(language, 'admin.installments')}</th>
                <th style={thStyle}>{t(language, 'admin.frequency')}</th>
                <th style={thStyle}>{t(language, 'admin.status')}</th>
                <th style={thStyle}>{t(language, 'admin.startDate')}</th>
              </tr>
            </thead>
            <tbody>
              {paymentPlans.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ ...tdStyle, textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                    {t(language, 'admin.noPaymentPlans')}
                  </td>
                </tr>
              ) : (
                paymentPlans.map(plan => (
                  <tr key={plan.id} style={trStyle}>
                    <td style={tdStyle}>{gigsMap[plan.gig_id]?.title || plan.gig_id.slice(0, 8)}</td>
                    <td style={tdStyle}>{profilesMap[plan.musician_id]?.name || profilesMap[plan.musician_id]?.email || plan.musician_id.slice(0, 8)}</td>
                    <td style={tdStyle}>{profilesMap[plan.venue_id]?.name || profilesMap[plan.venue_id]?.email || plan.venue_id.slice(0, 8)}</td>
                    <td style={tdStyle}>${parseFloat(plan.total_amount || 0).toLocaleString()}</td>
                    <td style={tdStyle}>{plan.installment_count} × ${parseFloat(plan.installment_amount || 0).toLocaleString()}</td>
                    <td style={tdStyle}>{plan.frequency}</td>
                    <td style={tdStyle}>
                      <span style={{
                        padding: '0.25rem 0.75rem',
                        borderRadius: '12px',
                        fontSize: '0.75rem',
                        fontWeight: 'bold',
                        background: plan.status === 'active' ? '#4caf50' : plan.status === 'completed' ? '#2196f3' : '#757575',
                        color: 'white'
                      }}>
                        {plan.status}
                      </span>
                    </td>
                    <td style={tdStyle}>{formatDateTime(plan.start_date)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const thStyle = {
  border: '1px solid var(--border-color)',
  padding: '1rem',
  backgroundColor: 'var(--bg-secondary)',
  textAlign: 'left',
  fontWeight: 'bold',
  color: 'var(--text-primary)',
  fontSize: '0.9rem',
};

const tdStyle = {
  border: '1px solid var(--border-color)',
  padding: '0.75rem',
  color: 'var(--text-primary)',
};

const trStyle = {
  borderBottom: '1px solid var(--border-color)',
  transition: 'background 0.2s ease',
};
