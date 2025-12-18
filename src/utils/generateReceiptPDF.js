import jsPDF from 'jspdf';
import 'jspdf-autotable';

/**
 * Generate a professional PDF receipt for a payment
 * @param {Object} payment - Payment object with all details
 * @param {Object} options - Additional options (isSent, language, etc.)
 */
export async function generateReceiptPDF(payment, options = {}) {
  const { isSent = false } = options;
  
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  let yPos = margin;

  // Colors
  const primaryColor = [255, 88, 0]; // Brand orange
  const darkColor = [30, 42, 71];
  const lightGray = [240, 240, 240];
  const textGray = [100, 100, 100];

  // Helper function to add logo
  async function addLogo() {
    try {
      // Try multiple possible logo paths
      const logoPaths = [
        '/icons/app_logo.png',
        '/build/icons/app_logo.png',
        '/src/icons/app_logo.png',
        'icons/app_logo.png'
      ];
      
      const img = new Image();
      img.crossOrigin = 'anonymous';
      
      return new Promise((resolve) => {
        let triedPaths = 0;
        
        const tryNextPath = () => {
          if (triedPaths >= logoPaths.length) {
            // All paths failed, use text header
            doc.setFontSize(24);
            doc.setTextColor(...primaryColor);
            doc.setFont('helvetica', 'bold');
            doc.text('KODA', margin, yPos + 10);
            yPos += 20;
            resolve();
            return;
          }
          
          img.onload = () => {
            try {
              const logoWidth = 40;
              const logoHeight = (img.height / img.width) * logoWidth;
              doc.addImage(img, 'PNG', margin, yPos, logoWidth, logoHeight);
              yPos += logoHeight + 10;
              resolve();
            } catch (err) {
              // If adding image fails, try next path
              triedPaths++;
              tryNextPath();
            }
          };
          
          img.onerror = () => {
            triedPaths++;
            tryNextPath();
          };
          
          img.src = logoPaths[triedPaths];
        };
        
        tryNextPath();
      });
    } catch (error) {
      // Fallback to text header
      doc.setFontSize(24);
      doc.setTextColor(...primaryColor);
      doc.setFont('helvetica', 'bold');
      doc.text('KODA', margin, yPos + 10);
      yPos += 20;
    }
  }

  // Add logo
  await addLogo();

  // Receipt Title
  doc.setFontSize(20);
  doc.setTextColor(...darkColor);
  doc.setFont('helvetica', 'bold');
  doc.text('PAYMENT RECEIPT', pageWidth - margin, yPos, { align: 'right' });
  yPos += 15;

  // Receipt Number
  doc.setFontSize(10);
  doc.setTextColor(...textGray);
  doc.setFont('helvetica', 'normal');
  const receiptNumber = payment.id.substring(0, 8).toUpperCase();
  doc.text(`Receipt #: ${receiptNumber}`, pageWidth - margin, yPos, { align: 'right' });
  yPos += 20;

  // Date
  const paymentDate = new Date(payment.created_at);
  const formattedDate = paymentDate.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  doc.setFontSize(11);
  doc.setTextColor(...darkColor);
  doc.text(`Date: ${formattedDate}`, margin, yPos);
  yPos += 10;

  // Payment Type
  const paymentType = payment.gig_id 
    ? 'Gig Payment' 
    : (payment.metadata?.listingId || payment.marketplace_listing ? 'Marketplace Purchase' : 'Payment');
  doc.text(`Type: ${paymentType}`, margin, yPos);
  yPos += 15;

  // Payment Details Table
  const payer = payment.payer || {};
  const payee = payment.payee || {};
  const otherParty = isSent ? payee : payer;
  const amount = parseFloat(payment.amount || 0);
  const currency = payment.currency || 'USD';

  const paymentDescription = payment.gig?.title || 
                             payment.marketplace_listing?.title || 
                             payment.metadata?.listingTitle || 
                             'Payment';
  
  const tableData = [
    ['Description', paymentDescription],
    ['Amount', new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount)],
    ['Status', payment.status?.toUpperCase() || 'COMPLETED'],
    ['Payment Method', 'Stripe'],
    [isSent ? 'Paid To' : 'Paid By', otherParty?.name || otherParty?.email || 'Unknown'],
  ];

  if (payment.stripe_payment_intent_id) {
    tableData.push(['Transaction ID', payment.stripe_payment_intent_id]);
  }

  doc.autoTable({
    startY: yPos,
    head: [['Item', 'Details']],
    body: tableData,
    theme: 'striped',
    headStyles: {
      fillColor: primaryColor,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 11
    },
    bodyStyles: {
      textColor: darkColor,
      fontSize: 10
    },
    alternateRowStyles: {
      fillColor: lightGray
    },
    margin: { left: margin, right: margin },
    styles: {
      cellPadding: 5,
      lineWidth: 0.5,
      lineColor: [200, 200, 200]
    }
  });

  yPos = doc.lastAutoTable.finalY + 20;

  // Amount Summary Box
  doc.setFillColor(...lightGray);
  doc.roundedRect(margin, yPos, pageWidth - (margin * 2), 30, 3, 3, 'F');
  
  doc.setFontSize(14);
  doc.setTextColor(...darkColor);
  doc.setFont('helvetica', 'bold');
  doc.text(
    isSent ? 'Total Paid' : 'Total Received',
    margin + 10,
    yPos + 12
  );

  doc.setFontSize(18);
  doc.setTextColor(...primaryColor);
  doc.text(
    new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount),
    pageWidth - margin - 10,
    yPos + 12,
    { align: 'right' }
  );

  yPos += 40;

  // Disclaimers Section
  if (yPos > pageHeight - 80) {
    doc.addPage();
    yPos = margin;
  }

  doc.setFontSize(10);
  doc.setTextColor(...textGray);
  doc.setFont('helvetica', 'bold');
  doc.text('IMPORTANT DISCLAIMERS', margin, yPos);
  yPos += 8;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  const disclaimers = [
    'This receipt serves as proof of payment for the transaction listed above.',
    'All payments are processed securely through Stripe, a third-party payment processor.',
    'Koda acts as a platform facilitator and is not a party to the transaction between buyer and seller.',
    'For disputes or refunds, please contact the other party directly or use Koda\'s dispute resolution system.',
    'This receipt is generated automatically and may be used for tax and record-keeping purposes.',
    'If you have any questions about this payment, please contact support at KodaMusicGroup@gmail.com.'
  ];

  disclaimers.forEach((disclaimer, index) => {
    if (yPos > pageHeight - 30) {
      doc.addPage();
      yPos = margin;
    }
    doc.text(`${index + 1}. ${disclaimer}`, margin + 5, yPos, { maxWidth: pageWidth - (margin * 2) - 10 });
    yPos += 8;
  });

  // Footer
  const footerY = pageHeight - 20;
  doc.setFontSize(8);
  doc.setTextColor(...textGray);
  doc.setFont('helvetica', 'italic');
  doc.text(
    'This is an automatically generated receipt. For questions, contact KodaMusicGroup@gmail.com',
    pageWidth / 2,
    footerY,
    { align: 'center' }
  );

  // Save the PDF
  const fileName = `Koda_Receipt_${receiptNumber}_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
}

