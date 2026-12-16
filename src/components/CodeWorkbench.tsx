import React, { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { CodeLanguage, CodeSnapshotParams, generateMirrorCode } from '../lib/codeTemplates';

interface CodeWorkbenchProps {
  params: CodeSnapshotParams;
}

const LANGUAGE_META: Record<CodeLanguage, { label: string; ext: string; filename: string }> = {
  typescript: { label: 'TypeScript', ext: 'ts', filename: '8bp-mirror-solver.ts' },
  javascript: { label: 'HTML5 Canvas', ext: 'html', filename: '8bp-mirror-canvas.html' },
  python: { label: 'Python 3', ext: 'py', filename: '8bp_mirror_solver.py' },
};

export const CodeWorkbench: React.FC<CodeWorkbenchProps> = ({ params }) => {
  const [language, setLanguage] = useState<CodeLanguage>('typescript');
  const [copied, setCopied] = useState(false);

  const code = useMemo(() => generateMirrorCode(language, params), [language, params]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for restricted clipboard environments
      const textarea = document.createElement('textarea');
      textarea.value = code;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownload = () => {
    const meta = LANGUAGE_META[language];
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = meta.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section id="source-code" className="pt-8 border-t border-slate-800/80">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-100 tracking-tight">
            Mirror Tools Source Code
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Standalone reflection and diamond solver synced live with your current table coordinates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex items-center p-1 rounded-lg bg-slate-900 border border-slate-800"
            role="tablist"
            aria-label="Code language selector"
          >
            {(['typescript', 'javascript', 'python'] as CodeLanguage[]).map((lang) => (
              <button
                key={lang}
                type="button"
                role="tab"
                aria-selected={language === lang}
                onClick={() => setLanguage(lang)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  language === lang
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {LANGUAGE_META[lang].label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Code'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .{LANGUAGE_META[language].ext}</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 text-xs text-slate-400">
          <span className="font-mono text-slate-300">{LANGUAGE_META[language].filename}</span>
          <span className="tabular-nums">
            Cue ({Math.round(params.cue.x)}, {Math.round(params.cue.y)}) · Object (
            {Math.round(params.object.x)}, {Math.round(params.object.y)}) · Pocket {params.pocketId}
          </span>
        </div>
        <pre className="p-5 text-xs leading-relaxed text-slate-200 font-mono overflow-x-auto max-h-[460px]">
          <code>{code}</code>
        </pre>
      </div>
    </section>
  );
};
