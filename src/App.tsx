import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { LogIn, LogOut } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LostItemManager } from './components/LostItemManager';
import { RetentionCalculator } from './components/RetentionCalculator';
import { auth, googleProvider } from './lib/firebase';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  async function handleSignIn() {
    setAuthNotice(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '로그인 중 오류가 발생했습니다.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthNotice(`로그인에 실패했습니다: ${message}`);
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    setAuthNotice(null);
    try {
      await signOut(auth);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '로그아웃 중 오류가 발생했습니다.';
      setAuthNotice(`로그아웃에 실패했습니다: ${message}`);
    }
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        {/* Top Bar Contract: 3 zones separated by gap-8 */}
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single text element wordmark */}
            <a
              href="#top"
              className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              분실물 관리 대장
            </a>

            {/* Zone 2: Clean single-line text navigation links */}
            <nav
              aria-label="주요 메뉴"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            >
              <a
                href="#registry"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                분실물 등록
              </a>
              <a
                href="#list"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                보관 목록
              </a>
              <a
                href="#retention"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                보관 기한 판정
              </a>
            </nav>

            {/* Zone 3: 1 primary action */}
            <div className="flex items-center shrink-0">
              {user ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>로그아웃</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={signingIn || !authReady}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{signingIn ? '로그인 중...' : 'Google 로그인'}</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main id="top" className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-8">
          <div className="mb-8">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              분실물 보관 및 이관 판정 워크스페이스
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl">
              습득물 접수와 반환 완료 상태를 기록하고, 습득일 기준 보관 기한 경과 여부를 즉시 판정합니다.
            </p>
            {authNotice && (
              <p
                role="alert"
                className="mt-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 inline-block"
              >
                {authNotice}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7">
              <LostItemManager
                authReady={authReady}
                user={user}
                onSignIn={handleSignIn}
                signingIn={signingIn}
              />
            </div>

            <div className="lg:col-span-5">
              <RetentionCalculator />
            </div>
          </div>
        </main>

        <footer className="border-t border-slate-200 bg-white">
          <div className="max-w-[1200px] mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
            <span>분실물 관리 대장 · 보관 기한 판정</span>
            <span>Firestore 실시간 동기화 및 클라이언트 판정 연산</span>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}
