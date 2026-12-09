import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  LogIn,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CATEGORY_MAX_LENGTH,
  db,
  FOUND_LOCATION_MAX_LENGTH,
  handleFirestoreError,
  ITEM_NAME_MAX_LENGTH,
  OperationType,
  VALID_ID_PATTERN,
} from '../lib/firebase';

export type ItemStatus = '보관중' | '반환 완료';

export interface LostItem {
  id: string;
  itemName: string;
  category: string;
  foundLocation: string;
  status: ItemStatus;
  ownerId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

interface LostItemManagerProps {
  authReady: boolean;
  user: User | null;
  onSignIn: () => Promise<void>;
  signingIn: boolean;
}

const CATEGORY_SUGGESTIONS = [
  '전자기기',
  '지갑·카드',
  '가방',
  '우산',
  '의류',
  '열쇠',
  '신분증·서류',
  '기타',
];

function formatTimestamp(ts: Timestamp | null): string {
  if (!ts) return '방금 전';
  const date = ts.toDate();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export function LostItemManager({
  authReady,
  user,
  onSignIn,
  signingIn,
}: LostItemManagerProps) {
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('');
  const [foundLocation, setFoundLocation] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [items, setItems] = useState<LostItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [statusFilter, setStatusFilter] = useState<'전체' | ItemStatus>('전체');
  const [searchQuery, setSearchQuery] = useState('');

  // Throw caught Firestore errors into React render phase so ErrorBoundary handles them
  if (asyncError) {
    throw asyncError;
  }

  const uid = user?.uid;
  const emailVerified = user?.emailVerified ?? false;

  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setItems([]);
      setLoadingList(false);
      return;
    }

    setLoadingList(true);
    const path = 'lostItems';
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const fetched: LostItem[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            itemName: String(data.itemName ?? ''),
            category: String(data.category ?? ''),
            foundLocation: String(data.foundLocation ?? ''),
            status: data.status === '반환 완료' ? '반환 완료' : '보관중',
            ownerId: String(data.ownerId ?? ''),
            createdAt: (data.createdAt as Timestamp | null) ?? null,
            updatedAt: (data.updatedAt as Timestamp | null) ?? null,
          };
        });

        fetched.sort((a, b) => {
          const aTime = a.createdAt ? a.createdAt.toMillis() : Date.now();
          const bTime = b.createdAt ? b.createdAt.toMillis() : Date.now();
          return bTime - aTime;
        });

        setItems(fetched);
        setLoadingList(false);
      },
      (error) => {
        setLoadingList(false);
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrappedError) {
          setAsyncError(
            wrappedError instanceof Error
              ? wrappedError
              : new Error(String(wrappedError))
          );
        }
      }
    );

    return unsubscribe;
  }, [authReady, uid, emailVerified]);

  const counts = useMemo(() => {
    let keeping = 0;
    let returned = 0;
    for (const item of items) {
      if (item.status === '보관중') keeping += 1;
      else returned += 1;
    }
    return { total: items.length, keeping, returned };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== '전체' && item.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.itemName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.foundLocation.toLowerCase().includes(q)
      );
    });
  }, [items, statusFilter, searchQuery]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!user) {
      setFormError('분실물을 등록하려면 먼저 Google 계정으로 로그인하세요.');
      return;
    }

    if (!user.emailVerified) {
      setFormError('이메일 인증이 완료된 Google 계정으로만 등록할 수 있습니다.');
      return;
    }

    const trimmedName = itemName.trim();
    const trimmedCategory = category.trim();
    const trimmedLocation = foundLocation.trim();

    if (!trimmedName || !trimmedCategory || !trimmedLocation) {
      setFormError('물품명, 분류, 발견 장소를 모두 입력하세요.');
      return;
    }

    if (trimmedName.length > ITEM_NAME_MAX_LENGTH) {
      setFormError(`물품명은 ${ITEM_NAME_MAX_LENGTH}자 이하로 입력하세요.`);
      return;
    }

    if (trimmedCategory.length > CATEGORY_MAX_LENGTH) {
      setFormError(`분류는 ${CATEGORY_MAX_LENGTH}자 이하로 입력하세요.`);
      return;
    }

    if (trimmedLocation.length > FOUND_LOCATION_MAX_LENGTH) {
      setFormError(`발견 장소는 ${FOUND_LOCATION_MAX_LENGTH}자 이하로 입력하세요.`);
      return;
    }

    if (!VALID_ID_PATTERN.test(user.uid)) {
      setFormError('사용자 식별자 형식이 올바르지 않습니다.');
      return;
    }

    setSubmitting(true);
    const path = 'lostItems';
    try {
      await addDoc(collection(db, path), {
        itemName: trimmedName,
        category: trimmedCategory,
        foundLocation: trimmedLocation,
        status: '보관중',
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setItemName('');
      setCategory('');
      setFoundLocation('');
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, path);
      } catch (wrappedError) {
        setAsyncError(
          wrappedError instanceof Error
            ? wrappedError
            : new Error(String(wrappedError))
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkReturned(item: LostItem) {
    if (!user || item.status === '반환 완료') return;
    setUpdatingId(item.id);
    const path = `lostItems/${item.id}`;
    try {
      await updateDoc(doc(db, 'lostItems', item.id), {
        status: '반환 완료',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } catch (wrappedError) {
        setAsyncError(
          wrappedError instanceof Error
            ? wrappedError
            : new Error(String(wrappedError))
        );
      }
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDelete(item: LostItem) {
    if (!user) return;
    setDeletingId(item.id);
    const path = `lostItems/${item.id}`;
    try {
      await deleteDoc(doc(db, 'lostItems', item.id));
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch (wrappedError) {
        setAsyncError(
          wrappedError instanceof Error
            ? wrappedError
            : new Error(String(wrappedError))
        );
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section
      id="registry"
      aria-labelledby="registry-heading"
      className="bg-white border border-slate-200 rounded-xl"
    >
      {/* Registration Section */}
      <div className="p-6 sm:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h2
              id="registry-heading"
              className="text-xl font-semibold tracking-tight text-slate-900"
            >
              분실물 등록 · 목록
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              습득 물품을 등록해 Firestore 대장에 보관하고 반환 상태를 관리합니다.
            </p>
          </div>
          {user && (
            <div className="text-xs text-slate-500">
              <span>담당자</span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className="font-medium text-slate-700">
                {user.displayName || user.email}
              </span>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="itemName"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                물품명
              </label>
              <input
                id="itemName"
                name="itemName"
                type="text"
                value={itemName}
                onChange={(e) => {
                  setItemName(e.target.value);
                  if (formError) setFormError(null);
                }}
                maxLength={ITEM_NAME_MAX_LENGTH}
                placeholder="예: 검정색 가죽 장지갑"
                required
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="category"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                분류
              </label>
              <input
                id="category"
                name="category"
                type="text"
                list="category-suggestions"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  if (formError) setFormError(null);
                }}
                maxLength={CATEGORY_MAX_LENGTH}
                placeholder="예: 지갑·카드"
                required
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-colors"
              />
              <datalist id="category-suggestions">
                {CATEGORY_SUGGESTIONS.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="foundLocation"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                발견 장소
              </label>
              <input
                id="foundLocation"
                name="foundLocation"
                type="text"
                value={foundLocation}
                onChange={(e) => {
                  setFoundLocation(e.target.value);
                  if (formError) setFormError(null);
                }}
                maxLength={FOUND_LOCATION_MAX_LENGTH}
                placeholder="예: 1층 중앙 로비 안내데스크"
                required
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-colors"
              />
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 pt-1">
            <span className="text-xs text-slate-500">
              등록 시 기본 상태는 <strong className="font-medium text-slate-700">보관중</strong>으로 저장됩니다.
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{submitting ? '등록 중...' : '등록하기'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Divider */}
      <div id="list" className="border-t border-slate-200 p-6 sm:p-7">
        {/* Toolbar: Unboxed counts + Filter controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-slate-600 tabular-nums">
            <span className="font-semibold text-slate-900">분실물 목록</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>전체 {counts.total}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>보관중 {counts.keeping}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>반환 완료 {counts.returned}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="보관 상태 필터"
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {(['전체', '보관중', '반환 완료'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === tab
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {user && items.length > 0 && (
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="물품·장소 검색"
                  aria-label="분실물 검색"
                  className="h-9 pl-8 pr-3 w-44 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                />
              </div>
            )}
          </div>
        </div>

        {/* List States */}
        <div className="mt-5">
          {!authReady ? (
            <div className="space-y-3" aria-label="인증 상태 확인 중">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-16 bg-slate-100 rounded-lg animate-pulse"
                />
              ))}
            </div>
          ) : !user ? (
            <div className="border border-dashed border-slate-300 rounded-lg p-8 text-center">
              <p className="text-sm font-medium text-slate-900">
                Firebase 분실물 대장을 사용하려면 로그인이 필요합니다
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Google 계정으로 로그인하면 등록한 분실물이 Firestore에 안전하게 저장되고 실시간으로 동기화됩니다.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="mt-5 inline-flex items-center justify-center gap-2 h-10 px-5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>{signingIn ? '로그인 중...' : 'Google 계정으로 로그인'}</span>
              </button>
            </div>
          ) : loadingList ? (
            <div className="space-y-3" aria-label="분실물 목록 불러오는 중">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-16 bg-slate-100 rounded-lg animate-pulse"
                />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="border border-dashed border-slate-300 rounded-lg p-8 text-center">
              <p className="text-sm font-medium text-slate-900">
                등록된 분실물이 없습니다
              </p>
              <p className="mt-1 text-sm text-slate-500">
                위 입력칸에 물품명, 분류, 발견 장소를 입력해 첫 분실물을 등록해 보세요.
              </p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="border border-slate-200 rounded-lg p-8 text-center">
              <p className="text-sm font-medium text-slate-900">
                조건에 맞는 분실물이 없습니다
              </p>
              <p className="mt-1 text-sm text-slate-500">
                필터나 검색어를 변경해 다른 항목을 확인하세요.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
              {filteredItems.map((item) => {
                const isReturned = item.status === '반환 완료';
                const isUpdating = updatingId === item.id;
                const isDeleting = deletingId === item.id;

                return (
                  <li
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {item.itemName}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.foundLocation}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {formatTimestamp(item.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                          isReturned ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {isReturned ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <Package className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{item.status}</span>
                      </span>

                      {!isReturned && (
                        <button
                          type="button"
                          onClick={() => handleMarkReturned(item)}
                          disabled={isUpdating || isDeleting}
                          className="h-9 px-3.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-900 hover:text-white hover:border-slate-900 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                        >
                          {isUpdating ? '처리 중...' : '반환 완료'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        disabled={isDeleting || isUpdating}
                        aria-label={`${item.itemName} 삭제`}
                        title="기록 삭제"
                        className="inline-flex items-center justify-center w-9 h-9 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50 transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
