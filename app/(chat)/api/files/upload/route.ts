import { put } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { auth } from '@/app/(auth)/auth';

// Use Blob instead of File since File is not available in Node.js environment
const FileSchema = z.object({
  file: z
    .instanceof(Blob)
    .refine((file) => file.size <= 5 * 1024 * 1024, {
      message: 'File size should be less than 5MB',
    })
    // Accept common image types and PDF
    .refine((file) => {
      const acceptedTypes = [
        'image/jpeg',
        'image/png',
        'image/gif',
        'image/webp',
        'image/svg+xml',
        'application/pdf'
      ];
      return acceptedTypes.includes(file.type);
    }, {
      message: 'File type should be an image (JPEG, PNG, GIF, WebP, SVG) or PDF',
    }),
});

export async function POST(request: Request) {
  const session = await auth();

  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (request.body === null) {
    return new Response('Request body is empty', { status: 400 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as Blob;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const validatedFile = FileSchema.safeParse({ file });

    if (!validatedFile.success) {
      const errorMessage = validatedFile.error.errors
        .map((error) => error.message)
        .join(', ');

      return NextResponse.json({ error: errorMessage }, { status: 400 });
    }

    // Get filename from formData since Blob doesn't have name property
    const filename = (formData.get('file') as File).name;
    const fileBuffer = await file.arrayBuffer();

    try {
      // Check if blob storage is configured
      if (!process.env.BLOB_READ_WRITE_TOKEN) {
        // For development, return a mock response
        console.warn('BLOB_READ_WRITE_TOKEN not configured. Returning mock upload response.');
        return NextResponse.json({
          url: `data:${file.type};base64,${Buffer.from(fileBuffer).toString('base64')}`,
          mediaType: file.type,
          name: filename,
        });
      }

      const data = await put(`${filename}`, fileBuffer, {
        access: 'public',
        contentType: file.type,
      });

      return NextResponse.json({
        url: data.url,
        mediaType: file.type,
        name: filename,
      });
    } catch (error) {
      console.error('Upload error:', error);
      return NextResponse.json({ 
        error: 'Upload failed. Please check BLOB_READ_WRITE_TOKEN configuration.' 
      }, { status: 500 });
    }
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to process request' },
      { status: 500 },
    );
  }
}
