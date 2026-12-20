import Link from 'next/link';
import { ArrowUpRight, CircleDot, Clock3, FileCode2, GitPullRequest, Sparkles } from 'lucide-react';
import { mockReview } from '@/lib/mockReview';

export default function ReviewsQueuePage() {
  return (
    <div className="min-h-full bg-[#0b0d10] px-5 py-8 text-[#e9edf3] md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-200">CodeSense / Review queue</p>
            <h1 className="text-3xl font-semibold tracking-[-0.045em]">Reviews</h1>
            <p className="mt-2 text-sm text-[#8d99a7]">AI findings, review progress, and decisions in one place.</p>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-[#29323e] bg-[#11161d] px-3 py-2 text-[11px] text-[#9ca8b6]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
            Webhook intake healthy
          </div>
        </div>

        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          {[
            { label: 'In progress', value: '01', note: 'AI is reading the diff', icon: CircleDot, tint: 'text-indigo-200' },
            { label: 'Awaiting your review', value: '01', note: 'Critical finding to check', icon: Sparkles, tint: 'text-amber-200' },
            { label: 'Reviewed this week', value: '18', note: '+4 from last week', icon: GitPullRequest, tint: 'text-emerald-200' },
          ].map(({ label, value, note, icon: Icon, tint }) => (
            <div key={label} className="rounded-xl border border-[#252d38] bg-[#11161d] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#8793a1]">{label}</span>
                <Icon className={`h-4 w-4 ${tint}`} aria-hidden="true" />
              </div>
              <p className="mt-4 font-mono text-3xl tracking-[-0.05em] text-[#f0f3f7]">{value}</p>
              <p className="mt-1 text-[10px] text-[#728090]">{note}</p>
            </div>
          ))}
        </div>

        <section className="overflow-hidden rounded-xl border border-[#252d38] bg-[#10141a]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252d38] px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold">Active review queue</h2>
              <p className="mt-1 text-[10px] text-[#7d8998]">Sorted by activity · 1 review shown</p>
            </div>
            <span className="rounded-full border border-indigo-300/20 bg-indigo-400/10 px-2.5 py-1 text-[10px] text-indigo-200">Live queue</span>
          </div>
          <Link
            href={`/reviews/${mockReview.id}`}
            className="group grid gap-4 px-5 py-5 transition-colors hover:bg-[#141a22] md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
          >
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-[10px] text-[#8190a0]">
                <span className="font-mono">{mockReview.owner}/{mockReview.repo}</span>
                <span className="text-[#4d5967]">·</span>
                <span className="font-mono">#{mockReview.prNumber}</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-300/20 bg-indigo-400/10 px-2 py-0.5 text-indigo-200"><span className="h-1 w-1 rounded-full bg-indigo-200" /> In progress</span>
              </div>
              <h3 className="truncate text-[15px] font-medium text-[#e9edf3] group-hover:text-white">{mockReview.title}</h3>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-[#7c8998]">
                <span className="inline-flex items-center gap-1.5"><FileCode2 className="h-3 w-3" aria-hidden="true" />{mockReview.changedFiles} files</span>
                <span className="font-mono"><span className="text-emerald-300">+{mockReview.addedLines}</span><span className="mx-1.5 text-[#556273]">/</span><span className="text-rose-300">−{mockReview.deletedLines}</span></span>
                <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3 w-3" aria-hidden="true" />Started 2m ago</span>
                <span className="inline-flex items-center gap-1.5">{mockReview.author}</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 md:justify-end">
              <div className="flex items-center gap-1.5 rounded-lg border border-[#303a47] bg-[#171d25] px-3 py-2 text-[10px] text-[#d3dbe5]">
                <span className="font-mono text-rose-200">1</span> critical
                <span className="mx-1 h-3 border-l border-[#394452]" />
                <span className="font-mono text-amber-200">1</span> warning
              </div>
              <ArrowUpRight className="h-4 w-4 text-[#718092] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-indigo-200" aria-hidden="true" />
            </div>
          </Link>
        </section>
      </div>
    </div>
  );
}
