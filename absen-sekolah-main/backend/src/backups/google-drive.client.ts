import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { request as httpsRequest } from 'node:https';
import { pipeline } from 'node:stream/promises';

interface DriveFile {
  id: string;
  name: string;
  createdTime: string;
}

interface DriveFileList {
  files?: DriveFile[];
  nextPageToken?: string;
}

interface UploadedDriveFile {
  id: string;
  name: string;
}

@Injectable()
export class GoogleDriveClient {
  isConfigured() {
    return Boolean(
      process.env.GOOGLE_DRIVE_CLIENT_ID &&
      process.env.GOOGLE_DRIVE_CLIENT_SECRET &&
      process.env.GOOGLE_DRIVE_REFRESH_TOKEN,
    );
  }

  private getClientCredentials() {
    const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET;
    const refreshToken = process.env.GOOGLE_DRIVE_REFRESH_TOKEN;

    if (!clientId || !clientSecret || !refreshToken) {
      throw new ServiceUnavailableException(
        'Integrasi Google Drive belum dikonfigurasi pada server.',
      );
    }

    return { clientId, clientSecret, refreshToken };
  }

  private async getAccessToken() {
    const credentials = this.getClientCredentials();
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
        refresh_token: credentials.refreshToken,
        grant_type: 'refresh_token',
      }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok) {
      throw new Error(
        `Google OAuth gagal memperbarui token (HTTP ${response.status}).`,
      );
    }

    const result = (await response.json()) as { access_token?: string };
    if (!result.access_token) {
      throw new Error('Google OAuth tidak mengembalikan access token.');
    }
    return result.access_token;
  }

  private async driveRequest<T>(
    path: string,
    accessToken: string,
    init: RequestInit = {},
  ): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${accessToken}`);
    const response = await fetch(`https://www.googleapis.com${path}`, {
      ...init,
      headers,
      signal: AbortSignal.timeout(30_000),
    });

    if (!response.ok) {
      const message = (await response.text()).slice(0, 1000);
      throw new Error(
        `Google Drive API gagal (HTTP ${response.status}): ${message}`,
      );
    }

    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  async ensureBackupFolder(folderId?: string | null) {
    if (folderId) return folderId;

    const accessToken = await this.getAccessToken();
    const folder = await this.driveRequest<{ id: string }>(
      '/drive/v3/files?fields=id',
      accessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'E-Absensi Backups',
          mimeType: 'application/vnd.google-apps.folder',
        }),
      },
    );

    if (!folder.id)
      throw new Error('Google Drive tidak mengembalikan ID folder.');
    return folder.id;
  }

  async uploadBackup(
    filePath: string,
    fileName: string,
    folderId?: string | null,
  ) {
    const accessToken = await this.getAccessToken();
    if (!folderId) {
      throw new Error('Folder backup Google Drive belum dibuat.');
    }
    const fileSize = (await stat(filePath)).size;

    const initResponse = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Type': 'application/octet-stream',
          'X-Upload-Content-Length': String(fileSize),
        },
        body: JSON.stringify({
          name: fileName,
          mimeType: 'application/octet-stream',
          parents: [folderId],
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );

    if (!initResponse.ok) {
      const message = (await initResponse.text()).slice(0, 1000);
      throw new Error(
        `Google Drive gagal menyiapkan unggahan (HTTP ${initResponse.status}): ${message}`,
      );
    }

    const uploadUrl = initResponse.headers.get('location');
    if (!uploadUrl) {
      throw new Error('Google Drive tidak mengembalikan URL unggahan.');
    }

    const parsedUploadUrl = new URL(uploadUrl);
    if (
      parsedUploadUrl.protocol !== 'https:' ||
      parsedUploadUrl.hostname !== 'www.googleapis.com'
    ) {
      throw new Error(
        'Google Drive mengembalikan URL unggahan yang tidak valid.',
      );
    }

    const uploaded = await this.streamUpload(
      uploadUrl,
      filePath,
      fileSize,
      accessToken,
    );
    if (!uploaded.id)
      throw new Error('Google Drive tidak mengembalikan ID file.');

    return { fileId: uploaded.id, folderId, fileSize };
  }

  private streamUpload(
    uploadUrl: string,
    filePath: string,
    fileSize: number,
    accessToken: string,
  ) {
    return new Promise<UploadedDriveFile>((resolve, reject) => {
      const request = httpsRequest(
        new URL(uploadUrl),
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/octet-stream',
            'Content-Length': String(fileSize),
          },
        },
        (response) => {
          let responseBody = '';
          response.setEncoding('utf8');
          response.on('data', (chunk: string) => {
            responseBody = `${responseBody}${chunk}`.slice(-4000);
          });
          response.on('end', () => {
            if (
              response.statusCode === undefined ||
              response.statusCode < 200 ||
              response.statusCode >= 300
            ) {
              reject(
                new Error(
                  `Unggahan Google Drive gagal (HTTP ${response.statusCode ?? 'tidak diketahui'}): ${responseBody}`,
                ),
              );
              return;
            }

            try {
              resolve(JSON.parse(responseBody) as UploadedDriveFile);
            } catch {
              reject(
                new Error(
                  'Google Drive mengembalikan respons file yang tidak valid.',
                ),
              );
            }
          });
        },
      );
      request.setTimeout(15 * 60_000, () => {
        request.destroy(
          new Error('Unggahan Google Drive melewati batas waktu.'),
        );
      });

      void pipeline(createReadStream(filePath), request).catch(reject);
      request.on('error', reject);
    });
  }

  async removeExpiredBackups(folderId: string, retentionDays: number) {
    const accessToken = await this.getAccessToken();
    const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    let pageToken: string | undefined;
    let deleted = 0;

    do {
      const query = new URLSearchParams({
        q: `'${folderId}' in parents and name contains 'e-absensi-' and trashed = false`,
        fields: 'nextPageToken,files(id,name,createdTime)',
        pageSize: '1000',
        orderBy: 'createdTime',
      });
      if (pageToken) query.set('pageToken', pageToken);

      const result = await this.driveRequest<DriveFileList>(
        `/drive/v3/files?${query}`,
        accessToken,
      );

      for (const file of result.files ?? []) {
        if (Date.parse(file.createdTime) >= cutoff) continue;

        await this.driveRequest<undefined>(
          `/drive/v3/files/${encodeURIComponent(file.id)}`,
          accessToken,
          { method: 'DELETE' },
        );
        deleted += 1;
      }

      pageToken = result.nextPageToken;
    } while (pageToken);

    return deleted;
  }
}
