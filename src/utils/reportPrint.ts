type Cell = string | number

type ReportSection = {
  title: string
  headers: string[]
  rows: Cell[][]
}

function escapeHtml(value: Cell): string {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char] ?? char)
}

export function printBusinessReport(
  period: string,
  sections: ReportSection[],
): void {
  const reportWindow = window.open(
    '',
    '_blank',
    'width=1000,height=850'
  )

  if (!reportWindow) {
    window.alert('Allow pop-ups to print the earnings report.')
    return
  }

  const content = sections.map(section => `
    <section>
      <h2>${escapeHtml(section.title)}</h2>
      <table>
        <thead>
          <tr>${section.headers.map(h =>
            `<th>${escapeHtml(h)}</th>`
          ).join('')}</tr>
        </thead>
        <tbody>
          ${section.rows.length
            ? section.rows.map(row => `
              <tr>${row.map(cell =>
                `<td>${escapeHtml(cell)}</td>`
              ).join('')}</tr>
            `).join('')
            : `<tr><td colspan="${section.headers.length}">
                No records for this period.
              </td></tr>`
          }
        </tbody>
      </table>
    </section>
  `).join('')

  reportWindow.document.open()

  reportWindow.document.write(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>MM STITCHING ART - Earnings Report</title>
      <style>
        @page {
          size: A4 portrait;
          margin: 14mm;
        }

        * { box-sizing: border-box; }

        body {
          margin: 0;
          background: white;
          color: #172438;
          font-family: Arial, sans-serif;
          font-size: 11px;
          line-height: 1.5;
        }

        .mm-report-logo {
          display: block;
          width: 300px;
          max-width: 100%;
          height: auto;
          object-fit: contain;
          margin: 0 auto 12px;
          background: white;
        }

        header {
          text-align: center;
          border-bottom: 2px solid #b49458;
          padding-bottom: 14px;
          margin-bottom: 18px;
        }

        h1 {
          font-size: 25px;
          margin: 0;
          letter-spacing: 1px;
        }

        h2 {
          font-size: 14px;
          margin: 18px 0 8px;
          break-after: avoid;
        }

        p { margin: 5px 0; }

        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 14px;
          table-layout: auto;
        }

        th, td {
          border: 1px solid #d5d9df;
          padding: 7px 8px;
          vertical-align: top;
          overflow-wrap: anywhere;
        }

        th {
          background: #172438;
          color: white;
          text-align: left;
          font-size: 10px;
        }

        td:last-child {
          text-align: right;
        }

        tr:nth-child(even) {
          background: #f5f6f8;
        }

        thead {
          display: table-header-group;
        }

        tr {
          break-inside: avoid;
          page-break-inside: avoid;
        }

        footer {
          border-top: 1px solid #b49458;
          padding-top: 10px;
          margin-top: 20px;
          text-align: center;
          color: #666;
          font-size: 10px;
        }

        .print-button {
          padding: 10px 20px;
          background: #172438;
          color: white;
          border: 0;
          cursor: pointer;
          margin-bottom: 16px;
        }

        @media screen {
          body {
            max-width: 900px;
            margin: 25px auto;
            padding: 20px;
          }
        }

        @media print {
          .print-button {
            display: none !important;
          }

          body {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
        }
      </style>
    </head>
    <body>
      <button class="print-button" onclick="window.print()">
        Print / Save as PDF
      </button>

      <header>
        <img
          class="mm-report-logo"
          src="${escapeHtml(new URL('/branding/brand-logo.png', window.location.origin).href)}"
          alt="MM STITCHING ART"
        />
        <p>BUSINESS EARNINGS REPORT</p>
        <p><strong>Period:</strong> ${escapeHtml(period)}</p>
      </header>

      ${content}

      <footer>
        MM STITCHING ART | Business Financial Report
        <p>Outstanding amounts reflect current unpaid balances.</p>
      </footer>
    </body>
    </html>
  `)

  reportWindow.document.close()
  reportWindow.focus()

  void Promise.all([
    reportWindow.document.fonts.ready,
    ...Array.from(reportWindow.document.images).map(image =>
      image.decode().catch(() => undefined)
    ),
  ]).then(() => {
    reportWindow.requestAnimationFrame(() => {
      reportWindow.print()
    })
  })
}
