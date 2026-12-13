
import jsPDF from 'jspdf';

export function generateAttemptPDF(result, reportType = 'all') {
  const doc = new jsPDF();

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;
  let y = 20;

  const formatMarks = value =>
    Number(value || 0).toFixed(2).replace(/\.?0+$/, '');

const formatText = text =>
  String(text ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[−–—]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\n\r\t]/g, '');

  const safeName = value =>
    String(value || 'Quiz').replace(/[^a-z0-9]/gi, '_');

  const questions = result.review || [];

  const filteredQuestions = questions.filter(q => {
    if (reportType === 'correct') return q.isCorrect;
    if (reportType === 'wrong') return q.selected && !q.isCorrect;
    if (reportType === 'unanswered') return !q.selected;
    return true;
  });

  const titles = {
    all: 'All Questions',
    correct: 'Correct Answers',
    wrong: 'Wrong Answers',
    unanswered: 'Unanswered Questions',
    complete: 'Complete Report'
  };

  const addPageIfNeeded = space => {
    if (y + space > pageHeight - 20) {
      doc.addPage();
      y = 20;
    }
  };

  const addText = (text, options = {}) => {
    const {
      size = 10,
      bold = false,
      color = [35, 35, 35],
      indent = 0
    } = options;

    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);

    const lines = doc.splitTextToSize(
      formatText(text),
      contentWidth - indent
    );

    const lineHeight = size * 0.48;
    addPageIfNeeded(lines.length * lineHeight + 5);

    doc.text(lines, margin + indent, y);
    y += lines.length * lineHeight + 5;
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(30, 27, 75);
  doc.text('WAYQUIZ FLOW', margin, y);

  y += 12;

  addText(result.quizTitle || 'Quiz Report', {
    size: 16,
    bold: true,
    color: [30, 27, 75]
  });

  addText(titles[reportType] || 'All Questions', {
    size: 12,
    bold: true,
    color: [99, 102, 241]
  });

  doc.setDrawColor(99, 102, 241);
  doc.line(margin, y, pageWidth - margin, y);
  y += 9;

  // Score summary
  addText(
    `Score: ${formatMarks(result.score)} / ${formatMarks(result.totalMarks)}`,
    { bold: true }
  );

  addText(`Percentage: ${formatMarks(result.percentage)}%`);
  addText(`Correct: ${result.correctCount || 0}`);
  addText(`Incorrect: ${result.incorrectCount || 0}`);
  addText(`Unanswered: ${result.unansweredCount || 0}`);

  addText(
    `Negative Marks Deducted: ${formatMarks(result.negativeMarksDeducted)}`
  );

  y += 5;

  addText(`Questions included: ${filteredQuestions.length}`, {
    bold: true,
    color: [30, 27, 75]
  });

  y += 3;

  // Question review
  filteredQuestions.forEach(q => {
    const originalIndex = questions.indexOf(q);

    addPageIfNeeded(35);

    addText(`Q${originalIndex + 1}. ${q.question}`, {
      bold: true,
      size: 11
    });

    q.options?.forEach((option, optionIndex) => {
      const letter = String.fromCharCode(65 + optionIndex);

      let suffix = '';

      if (option.isCorrect) {
        suffix = ' (Correct Answer)';
      } else if (option.selected) {
        suffix = ' (Your Answer)';
      }

      addText(`${letter}. ${option.text}${suffix}`, {
        indent: 5,
        size: 10,
        color: option.isCorrect
          ? [22, 128, 70]
          : option.selected
            ? [190, 45, 45]
            : [50, 50, 50]
      });
    });

    addText(
      `Status: ${
        q.isCorrect
          ? 'Correct'
          : q.selected
            ? 'Incorrect'
            : 'Unanswered'
      }`,
      { bold: true }
    );

    addText(`Marks Awarded: ${formatMarks(q.marksAwarded)}`);
    addText(`Negative Marks: ${formatMarks(q.marksDeducted)}`);

    if (reportType === 'complete' || reportType === 'all') {
      addText(
        `Explanation: ${q.explanation || 'No explanation provided.'}`,
        { size: 9, color: [80, 80, 80] }
      );
    }

    y += 5;
  });

  if (filteredQuestions.length === 0) {
    addText('No questions found in this category.');
  }

  // Page numbers
  const totalPages = doc.internal.getNumberOfPages();

  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);

    doc.text(
      `WayQuizFlow | Page ${page} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  }

  doc.save(
    `${safeName(result.quizTitle)}-${safeName(titles[reportType])}.pdf`
  );
}
