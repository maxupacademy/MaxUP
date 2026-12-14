import { useState, useEffect, useCallback } from 'react';

export interface NavState<T extends string> {
  view: T;
  params: Record<string, string>;
}

export function useUrlNavigation<T extends string>(
  defaultView: T,
  validViews: readonly T[]
) {
  const readFromUrl = useCallback((): NavState<T> => {
    const searchParams = new URLSearchParams(window.location.search);
    const rawView = searchParams.get('view') as T | null;
    const view = rawView && validViews.includes(rawView) ? rawView : defaultView;

    const params: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      if (key !== 'view') params[key] = value;
    });

    return { view, params };
  }, [defaultView, validViews]);

  const [navState, setNavState] = useState<NavState<T>>(readFromUrl);

  useEffect(() => {
    const handlePopState = () => {
      setNavState(readFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [readFromUrl]);

  const navigate = useCallback(
    (nextView: T, nextParams: Record<string, string | undefined> = {}, replace = false) => {
      const searchParams = new URLSearchParams();
      searchParams.set('view', nextView);

      Object.entries(nextParams).forEach(([k, v]) => {
        if (v !== undefined && v !== '') {
          searchParams.set(k, v);
        }
      });

      const nextUrl = `${window.location.pathname}?${searchParams.toString()}`;
      if (replace) {
        window.history.replaceState({ view: nextView }, '', nextUrl);
      } else {
        window.history.pushState({ view: nextView }, '', nextUrl);
      }

      const cleanParams: Record<string, string> = {};
      Object.entries(nextParams).forEach(([k, v]) => {
        if (v !== undefined && v !== '') cleanParams[k] = v;
      });

      setNavState({ view: nextView, params: cleanParams });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  return {
    activeView: navState.view,
    routeParams: navState.params,
    navigate,
  };
}
