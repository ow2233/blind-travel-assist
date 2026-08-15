"""Convert the literature review markdown to a Word document."""
import re
from docx import Document
from docx.shared import Pt, Inches, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn

doc = Document()

# --- Style setup ---
style = doc.styles['Normal']
font = style.font
font.name = '等线'
font.size = Pt(10.5)
style.element.rPr.rFonts.set(qn('w:eastAsia'), '等线')

# Read markdown
with open(r'C:\Users\Administrator\ow\blind-travel-assist\文献综述-参考文献汇总.md', 'r', encoding='utf-8') as f:
    lines = f.readlines()

i = 0
while i < len(lines):
    line = lines[i].rstrip()

    # Skip empty
    if not line:
        i += 1
        continue

    # Horizontal rule
    if line.strip() == '---':
        doc.add_paragraph('─' * 60)
        i += 1
        continue

    # Headers
    if line.startswith('# '):
        p = doc.add_paragraph()
        run = p.add_run(line[2:])
        run.bold = True
        run.font.size = Pt(22)
        i += 1
        continue
    elif line.startswith('## '):
        p = doc.add_paragraph()
        run = p.add_run(line[3:])
        run.bold = True
        run.font.size = Pt(16)
        i += 1
        continue
    elif line.startswith('### '):
        p = doc.add_paragraph()
        run = p.add_run(line[4:])
        run.bold = True
        run.font.size = Pt(13)
        i += 1
        continue
    elif line.startswith('#### '):
        p = doc.add_paragraph()
        run = p.add_run(line[5:])
        run.bold = True
        run.font.size = Pt(11)
        i += 1
        continue

    # Code blocks
    if line.startswith('```'):
        code_lines = []
        i += 1
        while i < len(lines) and not lines[i].rstrip().startswith('```'):
            code_lines.append(lines[i].rstrip())
            i += 1
        i += 1  # skip closing ```
        for cl in code_lines:
            p = doc.add_paragraph()
            run = p.add_run(cl)
            run.font.name = 'Consolas'
            run.font.size = Pt(9)
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
        continue

    # Tables
    if line.startswith('|') and i + 1 < len(lines) and lines[i + 1].strip().startswith('|') and '---' in lines[i + 1]:
        # Collect table lines
        table_lines = []
        while i < len(lines) and lines[i].strip().startswith('|'):
            table_lines.append(lines[i].strip())
            i += 1

        # Parse: line 0 = header, line 1 = separator, lines 2+ = data
        header_cells = [c.strip() for c in table_lines[0].split('|')[1:-1]]
        data_rows = []
        for tl in table_lines[2:]:
            data_rows.append([c.strip() for c in tl.split('|')[1:-1]])

        num_cols = len(header_cells)
        table = doc.add_table(rows=1 + len(data_rows), cols=num_cols)
        table.style = 'Light Grid Accent 1'
        table.alignment = WD_TABLE_ALIGNMENT.CENTER

        # Header
        for j, h in enumerate(header_cells):
            cell = table.rows[0].cells[j]
            cell.text = ''
            run = cell.paragraphs[0].add_run(h)
            run.bold = True
            run.font.size = Pt(9)

        # Data
        for r, row in enumerate(data_rows):
            for j, val in enumerate(row):
                if j < num_cols:
                    cell = table.rows[r + 1].cells[j]
                    cell.text = ''
                    run = cell.paragraphs[0].add_run(val)
                    run.font.size = Pt(9)
        doc.add_paragraph()  # space after table
        continue

    # Regular paragraph (handle inline formatting)
    p = doc.add_paragraph()
    # Process inline: **bold**, `code`, *italic*
    text = line
    parts = re.split(r'(\*\*.*?\*\*|`.*?`|\*.*?\*)', text)
    for part in parts:
        if part.startswith('**') and part.endswith('**'):
            run = p.add_run(part[2:-2])
            run.bold = True
        elif part.startswith('`') and part.endswith('`'):
            run = p.add_run(part[1:-1])
            run.font.name = 'Consolas'
            run.font.size = Pt(9)
        elif part.startswith('*') and part.endswith('*'):
            run = p.add_run(part[1:-1])
            run.italic = True
        else:
            p.add_run(part)
    i += 1

# Save
output_path = r'C:\Users\Administrator\ow\blind-travel-assist\文献综述-参考文献汇总.docx'
doc.save(output_path)
print(f'Saved to {output_path}')
