import config from '../config.js';

export function parsePagination(query) {
  const page = Math.max(1, Number(query.page) || config.pagination.defaultPage);
  const pageSize = Math.min(
    config.pagination.maxPageSize,
    Math.max(1, Number(query.pageSize) || config.pagination.defaultPageSize)
  );
  const offset = (page - 1) * pageSize;
  return { page, pageSize, offset };
}

export function parseCursor(query) {
  const cursor = Number(query.cursor) || 0;
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
  return { cursor, limit };
}
