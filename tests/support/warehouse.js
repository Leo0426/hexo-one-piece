'use strict';

/**
 * Warehouse Query 的最小替身。
 *
 * 主题脚本拿到的 `locals.posts` / `site.categories` 是 Warehouse 的 Query 对象。
 * 这里只实现脚本实际用到的查询形状，够用即可，不追求还原 Warehouse：
 *
 * - find({field: value}) 与 find({field: {$exists: bool}})
 * - sort('-date') / sort('name', 1) / sort({title: 1})
 * - filter / limit / toArray / forEach / length / slice / data
 *
 * 底层是真数组，所以 hexo-pagination 需要的 length 和 slice 天然可用。
 */

function matches(item, query) {
  return Object.keys(query).every(field => {
    const condition = query[field];

    if (condition && typeof condition === 'object' && '$exists' in condition) {
      return (item[field] !== undefined) === condition.$exists;
    }

    return item[field] === condition;
  });
}

function comparableValue(value) {
  return value && typeof value.valueOf === 'function' ? value.valueOf() : value;
}

function normalizeSort(field, order) {
  if (typeof field === 'string') {
    return field.startsWith('-')
      ? { key: field.slice(1), order: -1 }
      : { key: field, order: order === -1 ? -1 : 1 };
  }

  const key = Object.keys(field)[0];
  return { key, order: field[key] };
}

function compare(left, right) {
  if (typeof left === 'number' && typeof right === 'number') {
    return left - right;
  }

  return String(left).localeCompare(String(right));
}

function createQuery(items = []) {
  const query = items.slice();

  Object.defineProperties(query, {
    data: {
      get() {
        return items.slice();
      }
    },
    find: {
      value: filter => createQuery(items.filter(item => matches(item, filter)))
    },
    sort: {
      value: (field, order) => {
        const { key, order: direction } = normalizeSort(field, order);
        const sorted = items.slice().sort((left, right) => (
          compare(comparableValue(left[key]), comparableValue(right[key])) * direction
        ));

        return createQuery(sorted);
      }
    },
    filter: {
      value: predicate => createQuery(items.filter(predicate))
    },
    limit: {
      value: size => createQuery(items.slice(0, size))
    },
    toArray: {
      value: () => items.slice()
    }
  });

  return query;
}

/**
 * 构造 archive generator 需要的 moment 式日期：只暴露 year/month/date 与 valueOf。
 * month 从 0 开始，与 moment 一致——archive.js 依赖这个偏移。
 */
function createPostDate(isoDate) {
  const date = new Date(`${isoDate}T00:00:00Z`);

  return {
    year: () => date.getUTCFullYear(),
    month: () => date.getUTCMonth(),
    date: () => date.getUTCDate(),
    valueOf: () => date.valueOf()
  };
}

module.exports = {
  createQuery,
  createPostDate
};
