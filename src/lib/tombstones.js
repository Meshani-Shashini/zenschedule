const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

const assertUniqueIds = (items) => {
  if (!Array.isArray(items)) throw new TypeError("A tombstoned collection must be an array.");
  const ids = new Set();
  for (const item of items) {
    if (!isRecord(item) ||
      !((typeof item.id === "string" && item.id) || (typeof item.id === "number" && Number.isFinite(item.id)))) {
      throw new TypeError("Every tombstoned record must have a non-empty string or finite numeric id.");
    }
    if (ids.has(item.id)) throw new TypeError(`Duplicate tombstoned record id: ${item.id}`);
    ids.add(item.id);
  }
};

const deepEqual = (left, right) => {
  if (Object.is(left, right)) return true;
  if (!isRecord(left) || !isRecord(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
    return left.every((item, index) => deepEqual(item, right[index]));
  }

  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  return leftKeys.length === rightKeys.length &&
    leftKeys.every((key) => Object.prototype.hasOwnProperty.call(right, key) && deepEqual(left[key], right[key]));
};

export const activeRecords = (rawItems) => rawItems.filter((item) => item?.deleted !== true);

export const updateTombstonedRecords = (rawItems, proposedItems, now) => {
  assertUniqueIds(rawItems);
  assertUniqueIds(proposedItems);

  const currentActive = activeRecords(rawItems);
  if (deepEqual(currentActive, proposedItems)) return rawItems;

  const rawById = new Map(rawItems.map((item) => [item.id, item]));
  const proposedIds = new Set(proposedItems.map((item) => item.id));
  const active = [];
  const tombstones = [];

  for (const proposed of proposedItems) {
    const previous = rawById.get(proposed.id);
    if (!previous || previous.deleted === true) {
      active.push({ ...proposed, deleted: false, updatedAt: now });
    } else if (deepEqual(previous, proposed)) {
      active.push(previous);
    } else {
      active.push({ ...proposed, deleted: false, updatedAt: now });
    }
  }

  for (const previous of rawItems) {
    if (proposedIds.has(previous.id) || previous.deleted === true) continue;
    tombstones.push({ ...previous, deleted: true, updatedAt: now });
  }

  for (const previous of rawItems) {
    if (previous.deleted === true && !proposedIds.has(previous.id)) tombstones.push(previous);
  }

  return [...active, ...tombstones];
};

export const replaceTombstonedRecords = (replacement) => {
  assertUniqueIds(replacement);
  return replacement;
};

export const createTombstonedCollection = (rawItems, setRawItems, clock = Date.now) => ({
  items: activeRecords(rawItems),
  rawItems,
  set: (update) => {
    const now = clock();
    setRawItems((current) => {
      const currentItems = activeRecords(current);
      const proposed = typeof update === "function" ? update(currentItems) : update;
      return updateTombstonedRecords(current, proposed, now);
    });
  },
  replace: (replacement) => {
    setRawItems((current) => replaceTombstonedRecords(
      typeof replacement === "function" ? replacement(current) : replacement,
    ));
  },
});

export const moveBetween = (extras, backlog, id, destination, changes = {}, clock = Date.now) => {
  assertUniqueIds(extras);
  assertUniqueIds(backlog);
  if (destination !== "extras" && destination !== "backlog") {
    throw new TypeError('Move destination must be "extras" or "backlog".');
  }

  const source = destination === "extras" ? backlog : extras;
  const target = destination === "extras" ? extras : backlog;
  const moved = source.find((item) => item.id === id && item.deleted !== true);
  if (!moved) return { extras, backlog };

  const now = clock();
  const updated = { ...moved, ...changes, id: moved.id, deleted: false, updatedAt: now };
  const nextSource = source.filter((item) => item.id !== id);
  const nextTarget = [...target.filter((item) => item.id !== id), updated];

  return destination === "extras"
    ? { extras: nextTarget, backlog: nextSource }
    : { extras: nextSource, backlog: nextTarget };
};

export const moveTombstonedBetween = (rawExtras, rawBacklog, id, destination, sourceItem, clock = Date.now) => {
  if (destination !== "extras" && destination !== "backlog") {
    throw new TypeError('Move destination must be "extras" or "backlog".');
  }
  const extras = activeRecords(rawExtras);
  const backlog = activeRecords(rawBacklog);
  const source = destination === "extras" ? backlog : extras;
  if (!source.some((item) => item.id === id)) {
    return { extras: rawExtras, backlog: rawBacklog, moved: false };
  }
  const moveExtras = destination === "backlog" && sourceItem
    ? extras.map((item) => item.id === id ? sourceItem : item)
    : extras;
  const moveBacklog = destination === "extras" && sourceItem
    ? backlog.map((item) => item.id === id ? sourceItem : item)
    : backlog;
  const moved = moveBetween(moveExtras, moveBacklog, id, destination, {}, clock);
  const keepTombstones = (items, rawItems) => [
    ...items,
    ...rawItems.filter((item) => item?.deleted === true && item.id !== id),
  ];

  return {
    extras: keepTombstones(moved.extras, rawExtras),
    backlog: keepTombstones(moved.backlog, rawBacklog),
    moved: true,
  };
};
