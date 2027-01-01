const FONT = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;";

const escape = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const inline = (text: string): string =>
  escape(text).replace(/\*\*(.+?)\*\*/gs, '<strong>$1</strong>');

const isRow = (line: string | undefined): boolean => /^\s{2}[A-Za-z ]+:\s+\S/.test(line ?? '');

export const plain = (text: string): string => text.replaceAll('**', '');

export function html(text: string): string {
  let out = '';
  for (const paragraph of text.trim().split(/\n{2,}/)) {
    const lines = paragraph.split('\n');
    if (lines[0].startsWith('Regards,')) {
      out += `<p style="margin:0 0 6px;${FONT}font-size:15px;line-height:1.6;color:#1f2328">${inline(lines.shift()!)}</p>`;
      const signature = lines
        .map(
          (line, index) =>
            `<div style="${FONT}${
              index === 0
                ? 'font-size:15px;font-weight:600;color:#1f2328'
                : 'font-size:13px;color:#57606a'
            };line-height:1.6">${inline(line)}</div>`
        )
        .join('');
      out += `<div style="margin-top:0">${signature}</div>`;
      continue;
    }

    if (isRow(lines[0]) || (lines.length > 1 && isRow(lines[1]))) {
      let rows = '';
      if (!isRow(lines[0])) {
        rows = `<tr><td colspan="2" style="padding:0 0 4px;${FONT}font-size:15px;color:#1f2328">${inline(lines.shift()!)}</td></tr>`;
      }

      for (const line of lines) {
        const match = /^\s*([A-Za-z ]+):\s+(.*)$/.exec(line);
        if (match) {
          rows += `<tr><td style="padding:1px 14px 1px 0;${FONT}font-size:14px;color:#57606a;white-space:nowrap">${escape(match[1])}</td><td style="padding:1px 0;${FONT}font-size:14px;color:#1f2328">${inline(match[2])}</td></tr>`;
        }
      }

      out += `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;border-left:3px solid #d8dee4;padding-left:12px"><tbody>${rows}</tbody></table>`;
      continue;
    }

    out += `<p style="margin:0 0 16px;${FONT}font-size:15px;line-height:1.6;color:#1f2328">${lines.map(inline).join('<br>')}</p>`;
  }

  return `<!doctype html><html><body style="margin:0;padding:16px">${out}</body></html>`;
}
