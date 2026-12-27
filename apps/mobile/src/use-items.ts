import { ITEM_TITLE_MAX, type Item, type PagedItemRepository } from '@repo/shared';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useConnection } from './connection';
import { itemsKey, type ItemPages } from './lib/kept-data';

const SEARCH_DELAY = 300;

/** The text, after the person stopped typing for a moment. */
function useSettled(text: string): string {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(text);
    }, SEARCH_DELAY);
    return () => {
      clearTimeout(timer);
    };
  }, [text]);
  return settled;
}

const having = (search: string) => {
  const part = search.toLowerCase();
  return ({ title }: Item) => title.toLowerCase().includes(part);
};

/**
 * The items of a person, page after page. What is already here is shown at once, also while a search is
 * on its way. It asks again when the screen opens, when `visit` changes and when the internet comes back.
 */
export function useItems(
  repository: PagedItemRepository,
  userId: string,
  typed: string,
  visit: number,
) {
  const { reconnects } = useConnection();
  const client = useQueryClient();
  const wanted = typed.trim().slice(0, ITEM_TITLE_MAX);
  const search = useSettled(wanted);

  /** What a search finds in the list that is already here. */
  const matchesHere = () =>
    (client.getQueryData<ItemPages>(itemsKey(userId))?.pages ?? [])
      .flatMap((page) => page.items)
      .filter(having(search));

  const query = useInfiniteQuery({
    queryKey: itemsKey(userId, search),
    queryFn: ({ pageParam }) =>
      repository.listPage({ search, ...(pageParam !== null && { after: pageParam }) }),
    initialPageParam: null as Item | null,
    getNextPageParam: ({ items, hasMore }) => (hasMore ? items.at(-1) : undefined),
    // Results of a search are not needed after it.
    ...(search !== '' && { gcTime: 0 }),
    placeholderData: () =>
      search === ''
        ? undefined
        : { pages: [{ items: matchesHere(), hasMore: false }], pageParams: [null] },
  });
  const { data, isFetching, isFetchingNextPage, isFetchNextPageError, isError, refetch } = query;

  useEffect(() => {
    // Joins a request that is already on its way.
    void refetch({ cancelRefetch: false });
  }, [refetch, visit, reconnects]);

  // A search that failed has no data, and what was already shown stays.
  const loaded = data?.pages.flatMap((page) => page.items) ?? (search === '' ? [] : matchesHere());
  const isWaiting =
    data === undefined || query.isPlaceholderData || (isError && !isFetchNextPageError);
  const status: 'loading' | 'ready' | 'failed' = !isWaiting
    ? 'ready'
    : isFetching && !isFetchingNextPage
      ? 'loading'
      : isError
        ? 'failed'
        : 'ready';
  return {
    items: wanted === search ? loaded : loaded.filter(having(wanted)),
    status,
    /** The server answered for exactly this text, so an empty list really is empty. */
    isAnswered: data !== undefined && !query.isPlaceholderData && wanted === search,
    retry: () => void refetch(),
    more: {
      isThere: query.hasNextPage,
      isBusy: isFetchingNextPage,
      hasFailed: isFetchNextPageError,
      load: () => void query.fetchNextPage(),
    },
  };
}
