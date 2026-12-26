-- The first rule stripped only spaces and never limited the raw length. A title made of tabs or
-- line breaks was stored, and then the apps refused to read the whole list.
alter table public.items drop constraint items_title_check;

-- Keep in sync with newItemSchema in packages/shared: the same characters that JavaScript trims,
-- and at most ITEM_TITLE_MAX characters.
alter table public.items add constraint items_title_check check (
  char_length(title) <= 120
  and title ~ '[^\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]'
);
