import { json } from '@sveltejs/kit';
import { commitFile, GithubConfigError, GithubUploadError } from '$lib/server/github.js';

/**
 * POST /api/upload?tourId=…&index=…
 * Body: the raw WebP bytes (application/octet-stream).
 *
 * The image travels as raw binary rather than base64-in-JSON so the request body stays ~33%
 * smaller and clears the serverless 4.5 MB limit. Commits it to
 * static/uploads/{tourId}/{index}.webp and returns its public raw URL. The GitHub token stays on
 * the server, which base64-encodes the bytes for the Contents API.
 */
export async function POST({ request, url }) {
	const tourId = url.searchParams.get('tourId');
	const index = Number(url.searchParams.get('index'));

	if (!tourId || !Number.isInteger(index)) {
		return json({ error: 'tourId and a numeric index query param are required.' }, { status: 400 });
	}

	const bytes = Buffer.from(await request.arrayBuffer());
	if (bytes.length === 0) {
		return json({ error: 'Empty image body.' }, { status: 400 });
	}

	const path = `static/uploads/${tourId}/${index}.webp`;

	try {
		const result = await commitFile(path, bytes.toString('base64'), `Upload ${path}`);
		return json({ url: result.url, path: result.path });
	} catch (error) {
		if (error instanceof GithubConfigError || error instanceof GithubUploadError) {
			return json({ error: error.message }, { status: error.status });
		}
		throw error;
	}
}
