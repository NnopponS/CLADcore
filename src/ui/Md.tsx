import { Children, isValidElement, useState, type ReactNode } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/** A table cell that hides its answer until tapped. */
function Cover({ children, ...props }: React.ComponentProps<'td'>) {
  const [open, setOpen] = useState(false);
  return <td {...props}>{open ? <span className="uncovered">{children}</span> : <button type="button" className="covered" onClick={() => setOpen(true)}>?</button>}</td>;
}

/** `cover` hides every table cell except the first in each row. */
export function Md({ children, className = '', cover = false }: { children: string; className?: string; cover?: boolean }) {
  return (
    <div className={`md ${className}`}>
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          table: ({ node: _node, ...props }) => <div className="scroll-x"><table {...props} /></div>,
          ...(cover && {
            tr: ({ node: _node, children, ...props }) => (
              <tr {...props}>{Children.toArray(children).map((c, i) => (i && isValidElement(c) && c.type !== 'th' && (c.props as { node?: { tagName?: string } }).node?.tagName !== 'th' ? <Cover key={i}>{(c.props as { children?: ReactNode }).children}</Cover> : c))}</tr>
            ),
          }),
        }}
      >
        {children}
      </Markdown>
    </div>
  );
}

/** Question stems are plain text unless they carry code, a list or a table, so `i*2` is not read as emphasis. */
export function Stem({ text }: { text: string }) {
  return /```|`[^`]+`|^\s*(\d+\.|[-|])\s/m.test(text) ? <Md className="stem">{text}</Md> : <p className="stem plain">{text}</p>;
}
