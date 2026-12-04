const HTML_RESPONSE_REGEX = /^\s*(?:<!doctype\b|<html\b|<head\b|<body\b)/i;

export async function parseJsonApiResponse<T = any>(
  res: Response,
  fallbackErrorMessage = 'Request failed.'
): Promise<T> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const isJson = contentType.includes('application/json');
  const isHtml = contentType.includes('text/html');

  if (isHtml) {
    throw new Error(
      `API routing error: Received an HTML page instead of JSON (HTTP ${res.status}). Check that backend /api/* routes are configured and not falling through to index.html.`
    );
  }

  if (!isJson) {
    const rawText = await res.text().catch(() => '');
    if (HTML_RESPONSE_REGEX.test(rawText)) {
      throw new Error(
        `API routing error: Received an HTML page instead of JSON (HTTP ${res.status}). Check that backend /api/* routes are configured and not falling through to index.html.`
      );
    }
    if (!res.ok) {
      throw new Error(rawText.trim().slice(0, 240) || `${fallbackErrorMessage} (HTTP ${res.status}).`);
    }
    const trimmed = rawText.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        return JSON.parse(trimmed) as T;
      } catch {
        throw new Error('Received an invalid JSON response from the API server.');
      }
    }
    throw new Error(
      `API routing error: Expected JSON from the API server but received "${contentType || 'unknown content type'}" (HTTP ${res.status}).`
    );
  }

  let data: any;
  try {
    data = await res.json();
  } catch {
    throw new Error('Received a malformed JSON response from the API server.');
  }

  if (!res.ok) {
    throw new Error(data?.error || `${fallbackErrorMessage} (HTTP ${res.status}).`);
  }

  return data as T;
}
