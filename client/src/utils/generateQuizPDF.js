
import jsPDF from 'jspdf';

export function generateQuizPDF(quiz, includeAnswers = false) {
  const doc = new jsPDF();

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const margin = 18;
  const contentWidth = pageWidth - margin * 2;
  let y = 20;

const formatText = text =>
  String(text ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[−–—]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\n\r\t]/g, '');

  const addPageIfNeeded = (space = 15) => {
    if (y + space > pageHeight - 18) {
      doc.addPage();
      y = 20;
    }
  };

  const addText = (text, options = {}) => {
    const {
      size = 11,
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

    addPageIfNeeded(lines.length * (size * 0.45) + 4);

    doc.text(lines, margin + indent, y);
    y += lines.length * (size * 0.45) + 4;
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(30, 27, 75);
  doc.text('WAYQUIZ FLOW', margin, y);

  y += 12;

  addText(quiz.title || 'Question Paper', {
    size: 16,
    bold: true,
    color: [30, 27, 75]
  });

  doc.setDrawColor(99, 102, 241);
  doc.line(margin, y, pageWidth - margin, y);

  y += 9;

  if (quiz.description) {
    addText(quiz.description, {
      size: 10,
      color: [90, 90, 90]
    });
  }

  addText(
    `Duration: ${quiz.durationMinutes || 0} minutes`,
    { bold: true }
  );

  addText(
    `Total Questions: ${quiz.questions?.length || 0}`,
    { bold: true }
  );

  addText(
    `Marks: ${quiz.correctMarks ?? 0} per correct answer`,
    { bold: true }
  );

  addText(
    `Negative Marks: ${quiz.negativeMarks ?? 0} per wrong answer`,
    { bold: true }
  );

  y += 3;

  addText('INSTRUCTIONS', {
    bold: true,
    size: 12,
    color: [30, 27, 75]
  });

  addText('1. Read each question carefully.');
  addText('2. Select the correct option(s).');
  addText('3. Unanswered questions carry zero marks.');

  y += 5;

  // Questions
  quiz.questions?.forEach((question, index) => {
    addPageIfNeeded(25);

    addText(`Q${index + 1}. ${question.text}`, {
      bold: true,
      size: 11
    });

    question.options?.forEach((option, optionIndex) => {
      const letter = String.fromCharCode(65 + optionIndex);

      addText(`${letter}. ${option.text}`, {
        indent: 5,
        size: 10
      });
    });

    if (includeAnswers) {
      const correctOptions = question.options
        ?.filter(option => option.isCorrect)
        .map(option => option.text);

      addText(
        `Correct Answer: ${correctOptions?.join(', ') || 'Not specified'}`,
        {
          bold: true,
          color: [22, 128, 70]
        }
      );

      if (question.explanation) {
        addText(`Explanation: ${question.explanation}`, {
          color: [80, 80, 80],
          size: 10
        });
      }
    }

    y += 5;
  });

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

  const suffix = includeAnswers ? 'Answer-Key' : 'Question-Paper';

  doc.save(
    `${(quiz.title || 'Quiz').replace(/[^a-z0-9]/gi, '_')}-${suffix}.pdf`
  );
}
