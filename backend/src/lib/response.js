// ── 统一 API 响应格式 ──────────────────────────────────────────────────

export function success(res, data = null, message = 'ok') {
  const body = { success: true, message };
  if (data !== null && data !== undefined) body.data = data;
  return res.json(body);
}

export function paginated(res, { list, total, page, pageSize }) {
  return res.json({
    success: true,
    data: {
      list,
      pagination: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    },
  });
}

export function cursored(res, { list, hasMore, nextCursor }) {
  return res.json({
    success: true,
    data: { list, hasMore, nextCursor },
  });
}

export function fail(res, statusCode, message, code) {
  return res.status(statusCode).json({
    success: false,
    message,
    ...(code && { code }),
  });
}
