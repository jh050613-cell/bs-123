import { AlertCircle, AlertTriangle, Calculator, CheckCircle2 } from 'lucide-react';
import React, { FormEvent, useState } from 'react';

interface CalculationResult {
  elapsedDays: number;
  retentionDays: number;
  remainingDays: number;
  status: '이관 대상' | '보관 중';
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseUtcDayMs(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = Date.UTC(year, month - 1, day);
  return Number.isNaN(utc) ? null : utc;
}

export function RetentionCalculator() {
  const [foundDate, setFoundDate] = useState('');
  const [referenceDate, setReferenceDate] = useState(() => getTodayDateString());
  const [retentionDaysInput, setRetentionDaysInput] = useState('180');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CalculationResult | null>(null);

  function handleCalculate(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const foundMs = parseUtcDayMs(foundDate);
    const refMs = parseUtcDayMs(referenceDate);

    if (foundMs === null || refMs === null) {
      setResult(null);
      setError('습득일과 기준일을 모두 올바르게 선택하세요.');
      return;
    }

    const parsedRetention = Number(retentionDaysInput);
    if (
      retentionDaysInput.trim() === '' ||
      Number.isNaN(parsedRetention) ||
      !Number.isFinite(parsedRetention) ||
      parsedRetention < 0
    ) {
      setResult(null);
      setError('보관 기한(일)은 0 이상의 숫자로 입력하세요.');
      return;
    }

    const retentionDays = Math.floor(parsedRetention);
    const msPerDay = 86_400_000;
    const elapsedDays = Math.round((refMs - foundMs) / msPerDay);

    if (elapsedDays < 0) {
      setResult(null);
      setError('기준일은 습득일과 같거나 그 이후 날짜여야 합니다.');
      return;
    }

    if (elapsedDays >= retentionDays) {
      setResult({
        elapsedDays,
        retentionDays,
        remainingDays: 0,
        status: '이관 대상',
      });
    } else {
      setResult({
        elapsedDays,
        retentionDays,
        remainingDays: retentionDays - elapsedDays,
        status: '보관 중',
      });
    }
  }

  return (
    <section
      id="retention"
      aria-labelledby="retention-heading"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7"
    >
      <div>
        <h2
          id="retention-heading"
          className="text-xl font-semibold tracking-tight text-slate-900"
        >
          보관 기한 판정기
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          습득일과 기준일 차이로 경과일을 계산해 이관 여부를 판정합니다.
        </p>
      </div>

      <form onSubmit={handleCalculate} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="foundDate"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            습득일
          </label>
          <input
            id="foundDate"
            name="foundDate"
            type="date"
            value={foundDate}
            onChange={(e) => {
              setFoundDate(e.target.value);
              if (error) setError(null);
            }}
            required
            className="w-full h-10 px-3 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor="referenceDate"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            기준일
          </label>
          <input
            id="referenceDate"
            name="referenceDate"
            type="date"
            value={referenceDate}
            onChange={(e) => {
              setReferenceDate(e.target.value);
              if (error) setError(null);
            }}
            required
            className="w-full h-10 px-3 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor="retentionDays"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            보관 기한(일)
          </label>
          <input
            id="retentionDays"
            name="retentionDays"
            type="number"
            min={0}
            step={1}
            value={retentionDaysInput}
            onChange={(e) => {
              setRetentionDaysInput(e.target.value);
              if (error) setError(null);
            }}
            placeholder="예: 180"
            required
            className="w-full h-10 px-3 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-colors"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-2 h-10 px-5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Calculator className="w-4 h-4" aria-hidden="true" />
          <span>계산하기</span>
        </button>
      </form>

      <div className="mt-6 pt-6 border-t border-slate-200">
        {result ? (
          <div aria-live="polite" className="space-y-4">
            <div
              className={`flex items-start justify-between gap-4 p-4 rounded-lg border ${
                result.status === '이관 대상'
                  ? 'bg-red-50/70 border-red-200 text-red-900'
                  : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {result.status === '이관 대상' ? (
                  <AlertTriangle
                    className="w-5 h-5 text-red-600 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCircle2
                    className="w-5 h-5 text-emerald-600 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <div className="text-xs font-medium opacity-80">판정 결과</div>
                  <div className="text-lg font-bold tracking-tight">
                    {result.status}
                  </div>
                </div>
              </div>

              {result.status === '보관 중' && (
                <div className="text-right">
                  <div className="text-xs font-medium opacity-80">남은 일수</div>
                  <div className="text-lg font-bold font-mono-tabular">
                    {result.remainingDays}일
                  </div>
                </div>
              )}
            </div>

            <dl className="grid grid-cols-3 gap-3 text-sm">
              <div className="p-3 bg-slate-50 rounded-lg">
                <dt className="text-xs text-slate-500">경과일</dt>
                <dd className="mt-1 font-semibold text-slate-900 font-mono-tabular">
                  {result.elapsedDays}일
                </dd>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg">
                <dt className="text-xs text-slate-500">보관 기한</dt>
                <dd className="mt-1 font-semibold text-slate-900 font-mono-tabular">
                  {result.retentionDays}일
                </dd>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg">
                <dt className="text-xs text-slate-500">
                  {result.status === '이관 대상' ? '초과 일수' : '남은 일수'}
                </dt>
                <dd className="mt-1 font-semibold text-slate-900 font-mono-tabular">
                  {result.status === '이관 대상'
                    ? `${result.elapsedDays - result.retentionDays}일`
                    : `${result.remainingDays}일`}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <div className="text-sm text-slate-500 space-y-1.5">
            <p className="font-medium text-slate-700">판정 기준 안내</p>
            <p>
              경과일 = 기준일 − 습득일
            </p>
            <p>
              경과일이 보관 기한 이상이면 <strong className="font-medium text-slate-800">이관 대상</strong>, 미만이면 <strong className="font-medium text-slate-800">보관 중</strong>과 남은 일수를 표시합니다.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
