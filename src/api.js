export async function postJson(path, body) {
  let response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  } catch (error) {
    console.error('Unable to reach room service:', error);
    throw new Error('Could not reach the room service. Check your connection and server.');
  }

  if (response.status === 429) {
    throw new Error('Too many requests. Please wait a moment and try again.');
  }

  const text = await response.text();
  let result;
  try {
    result = JSON.parse(text);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    console.error(`Invalid room service response for ${path} (HTTP ${response.status}).`);
    throw new Error(`Room service returned an invalid response (HTTP ${response.status}). Check that the server API is running.`);
  }
  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw new Error(`Room service returned an invalid response (HTTP ${response.status}).`);
  }
  if (!response.ok) throw new Error(typeof result.error === 'string' && result.error ? result.error : `Room request failed (HTTP ${response.status}).`);
  return result;
}
