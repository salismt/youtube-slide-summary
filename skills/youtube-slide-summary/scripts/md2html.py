#!/usr/bin/env python3
"""Markdown -> HTML for pasting into Google Docs.

Covers what the summary template uses: headings, nested lists (2-space indent),
tables, fenced code, blockquotes, rules, bold/italic/inline code/links.
Headings get font-weight:normal, otherwise Docs saves them as bold headings.
usage: md2html.py summary.md > summary.html
"""
import html, re, sys


def inline(s):
    codes = []
    s = re.sub(r"`([^`]+)`", lambda m: (codes.append(m.group(1)), f"\x00{len(codes) - 1}\x00")[1], s)
    s = html.escape(s, quote=False)
    s = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    s = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<i>\1</i>", s)
    s = s.replace("\\*", "*")
    return re.sub("\x00(\\d+)\x00", lambda m: "<code>" + html.escape(codes[int(m.group(1))]) + "</code>", s)


L = open(sys.argv[1]).read().split("\n")
out, stack, i = [], [], 0


def close_lists(level=-1):
    while stack and stack[-1][0] > level:
        out.append(f"</{stack.pop()[1]}>")


while i < len(L):
    ln = L[i]
    s = ln.rstrip()
    m = re.match(r"^(\s*)```(\w*)\s*$", s)
    if m:
        ind, j, body = len(m.group(1)), i + 1, []
        while j < len(L) and not re.match(r"^\s*```\s*$", L[j]):
            body.append(L[j][ind:] if L[j][:ind].strip() == "" else L[j])
            j += 1
        if not stack:
            close_lists()
        out.append("<pre><code>" + html.escape("\n".join(body)) + "</code></pre>")
        i = j + 1
        continue
    if not s.strip():
        i += 1
        continue
    if s.lstrip().startswith("|"):  # tables, also when indented under a bullet
        close_lists()
        rows = []
        while i < len(L) and L[i].lstrip().startswith("|"):
            rows.append([c.strip() for c in L[i].strip().strip("|").split("|")])
            i += 1
        t = "<table border=1><tr>" + "".join(f"<th>{inline(c)}</th>" for c in rows[0]) + "</tr>"
        for r in rows[2:]:
            t += "<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>"
        out.append(t + "</table>")
        continue
    m = re.match(r"^(\s*)([*-]|\d+\.)\s+(.*)$", s)
    if m:
        lvl = len(m.group(1)) // 2
        tag = "ol" if m.group(2)[0].isdigit() else "ul"
        close_lists(lvl)
        if not stack or stack[-1][0] < lvl:
            out.append(f"<{tag}>")
            stack.append((lvl, tag))
        out.append("<li>" + inline(m.group(3).rstrip()) + "</li>")
        i += 1
        continue
    if re.match(r"^\s{2,}\S", ln) and stack:
        out.append("<p>" + inline(s.strip()) + "</p>")
        i += 1
        continue
    close_lists()
    if re.match(r"^-{3,}$", s):
        out.append("<hr>")
    elif m := re.match(r"^(#{1,6})\s+(.*)$", s):
        n = len(m.group(1))
        out.append(f'<h{n} style="font-weight:normal">{inline(m.group(2))}</h{n}>')
    elif s.startswith(">"):
        out.append("<blockquote><p>" + inline(s.lstrip("> ")) + "</p></blockquote>")
    elif s.startswith("|"):
        rows = []
        while i < len(L) and L[i].startswith("|"):
            rows.append([c.strip() for c in L[i].strip().strip("|").split("|")])
            i += 1
        t = "<table border=1><tr>" + "".join(f"<th>{inline(c)}</th>" for c in rows[0]) + "</tr>"
        for r in rows[2:]:
            t += "<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>"
        out.append(t + "</table>")
        continue
    else:
        para = [s.strip()]
        while i + 1 < len(L) and L[i + 1].strip() and not re.match(r"^(\s*([*-]|\d+\.)\s|#|>|\||```|-{3,}$)", L[i + 1]):
            i += 1
            para.append(L[i].strip())
        out.append("<p>" + inline(" ".join(para)) + "</p>")
    i += 1
close_lists()
print("\n".join(out))
