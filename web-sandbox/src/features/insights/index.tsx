import { Link } from 'react-router-dom';
import { BarChart3, ArrowDownRight, ShieldCheck, Activity, LayoutDashboard } from 'lucide-react';
import { eventBus } from '../../lib/eventBus';
import { CHAPTER_NAV_ITEMS } from './data';
import { ChapterOneRealWorld } from './ChapterOneRealWorld';
import { ChapterTwoWarehouse } from './ChapterTwoWarehouse';
import { ChapterThreeScmLab } from './ChapterThreeScmLab';
import { ChapterFourAiEval } from './ChapterFourAiEval';

export function InsightsPage() {
  return (
    <div className="bg-rice-surface pb-16">
      {/* Hero Header */}
      <div className="border-b border-cloudBorder bg-white/80">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sealVermilion px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-ricePaper">
              <BarChart3 className="h-3.5 w-3.5" />
              Portfolio Analytics Showcase
            </span>
            <span className="rounded-full border border-cloudBorder bg-ricePaper px-3 py-1 text-[11px] font-medium text-ink/80">
              Zero-PII · Revenue-only · Single-Artisan Design
            </span>
          </div>
          <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-5xl">
            Phương Án A — Song Kiếm Hợp Bích cho CV MoMo Data Analyst
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink/80 sm:text-base">
            Bốn chương nối tiếp từ bài toán thị trường thật (GA4 BigQuery &amp; Olist), kiến trúc dữ liệu
            3 tầng Zero-PII, kiểm chứng A/B Testing với 4 bẫy đối kháng cho đến Text-to-SQL AI Agent
            có rào chắn an toàn đọc-duy-nhất.
          </p>

          {/* Recruiter & Technical Reviewer Quick-Access Block */}
          <div className="mt-6 rounded-2xl border border-ink/20 bg-ink p-5 text-ricePaper shadow-sm sm:p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-ricePaper/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-ricePaper">
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
                  Lối tắt dành cho Nhà tuyển dụng &amp; Reviewer Kỹ thuật
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-ricePaper/90">
                  Trang vận hành nội bộ (<code className="rounded bg-ricePaper/15 px-1.5 py-0.5 font-mono text-xs text-ricePaper">/ops</code>)
                  được chủ ý ẩn khỏi thanh điều hướng chính của cửa hàng để giữ trải nghiệm phòng tranh thuần túy
                  cho khách xem hàng. Reviewer có thể truy cập nhanh 2 công cụ kiểm chứng kỹ thuật tại đây:
                </p>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap lg:shrink-0">
                <Link
                  to="/ops"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-ricePaper px-4 py-2.5 text-xs font-semibold text-ink transition hover:bg-white sm:text-sm"
                >
                  <LayoutDashboard className="h-4 w-4 text-sealVermilion" />
                  Mở Bảng Vận Hành Sandbox 3 Vai Trò (/ops)
                </Link>
                <button
                  type="button"
                  onClick={() => eventBus.openInspector()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-ricePaper/40 bg-sealVermilion px-4 py-2.5 text-xs font-semibold text-ricePaper transition hover:bg-red-700 sm:text-sm"
                >
                  <Activity className="h-4 w-4" />
                  Mở Live Event Inspector (8 web_events Zero-PII)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Quick Chapter Jump Nav */}
      <div className="sticky top-0 z-20 border-b border-cloudBorder bg-ricePaper/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-2.5 sm:px-6">
          {CHAPTER_NAV_ITEMS.map((chapter) => (
            <a
              key={chapter.id}
              href={`#${chapter.id}`}
              className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-cloudBorder bg-white px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-sealVermilion hover:text-sealVermilion"
            >
              <span className="font-mono text-[10px] font-bold text-sealVermilion">
                {chapter.num}
              </span>
              <span>{chapter.shortTitle}</span>
              <span className="hidden font-mono text-[10px] text-ink/70 md:inline">
                {chapter.sourceTag}
              </span>
              <ArrowDownRight className="h-3 w-3 opacity-75 transition group-hover:opacity-100" />
            </a>
          ))}
        </div>
      </div>

      {/* 4 Chapters */}
      <div className="mx-auto max-w-7xl space-y-8 px-4 pt-8 sm:px-6">
        <ChapterOneRealWorld />
        <ChapterTwoWarehouse />
        <ChapterThreeScmLab />
        <ChapterFourAiEval />
      </div>
    </div>
  );
}
