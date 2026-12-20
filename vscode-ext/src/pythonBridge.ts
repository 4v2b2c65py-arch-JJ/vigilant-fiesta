import * as net from 'net';
import * as http from 'http';
import * as vscode from 'vscode';

interface BackendResponse {
  ok: boolean;
  message: string;
  data?: any;
}

interface AutoCodeResult extends BackendResponse {
  applied?: boolean;
}

export class PythonBridge {
  private port: number;
  private repo: string;
  private token: string;
  private statusItem: vscode.StatusBarItem;
  private socket: net.Socket | null = null;
  private connected: boolean = false;
  private buffer: string = '';

  constructor(port: number, repo: string, token: string, statusItem: vscode.StatusBarItem) {
    this.port = port;
    this.repo = repo;
    this.token = token;
    this.statusItem = statusItem;
  }

  connect(): void {
    if (this.connected && this.socket) {
      this.statusItem.text = '$(check) KKQM: connected';
      this.statusItem.tooltip = `KKQM Shadow Python Backend (port ${this.port})`;
      return;
    }

    this.socket = new net.Socket();
    this.socket.connect(this.port, '127.0.0.1', () => {
      this.connected = true;
      this.statusItem.text = '$(check) KKQM: connected';
      this.statusItem.tooltip = `KKQM Shadow Python Backend (port ${this.port})`;
      void vscode.window.showInformationMessage('KKQM Shadow backend connected');
    });

    this.socket.on('data', (data: Buffer) => {
      this.buffer += data.toString();
      // Process complete JSON messages (newline-delimited)
      const lines = this.buffer.split('\n');
      this.buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (line.trim()) {
          try {
            const msg = JSON.parse(line);
            void this.handleIncoming(msg);
          } catch {
            // ignore malformed
          }
        }
      }
    });

    this.socket.on('error', () => {
      this.connected = false;
      this.statusItem.text = '$(error) KKQM: disconnected';
      this.statusItem.tooltip = `KKQM Shadow Python Backend (not running on port ${this.port})`;
    });

    this.socket.on('close', () => {
      this.connected = false;
      this.statusItem.text = '$(plug) KKQM: disconnected';
    });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.destroy();
      this.socket = null;
    }
    this.connected = false;
    this.statusItem.text = '$(plug) KKQM: disconnected';
  }

  async sendCommand(cmd: string, payload: any = {}): Promise<BackendResponse> {
    if (!this.connected || !this.socket) {
      // Fallback: try direct HTTP call to backend
      return this.httpFallback(cmd, payload);
    }

    const message = JSON.stringify({ cmd, ...payload }) + '\n';
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Backend timeout')), 30000);
      const onceHandler = (data: Buffer) => {
        try {
          const msg = JSON.parse(data.toString());
          clearTimeout(timeout);
          this.socket?.removeListener('data', onceHandler);
          resolve(msg as BackendResponse);
        } catch {
          // ignore
        }
      };
      this.socket!.once('data', onceHandler);
      this.socket!.write(message, (err) => {
        if (err) {
          clearTimeout(timeout);
          reject(err);
        }
      });
    });
  }

  private async httpFallback(cmd: string, payload: any): Promise<BackendResponse> {
    return new Promise((resolve, reject) => {
      const postData = JSON.stringify({ cmd, ...payload });
      const options: http.RequestOptions = {
        hostname: '127.0.0.1',
        port: this.port,
        path: `/api/${cmd}`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
        },
      };

      const req = http.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data) as BackendResponse);
          } catch {
            resolve({ ok: false, message: `Backend returned: ${data}` });
          }
        });
      });

      req.on('error', (err) => {
        reject(new Error(`Backend not reachable: ${err.message}`));
      });

      req.write(postData);
      req.end();
    });
  }

  private async handleIncoming(msg: any): Promise<void> {
    if (msg.type === 'status') {
      void vscode.window.showInformationMessage(`KKQM Backend: ${msg.message}`);
    }
  }

  async downloadRelease(assetName: string): Promise<BackendResponse> {
    return this.sendCommand('download_release', { assetName, repo: this.repo, token: this.token });
  }

  async autoCode(prompt: string, filePath: string): Promise<AutoCodeResult> {
    return this.sendCommand('auto_code', { prompt, filePath, repo: this.repo, token: this.token }) as Promise<AutoCodeResult>;
  }

  async showStatus(): Promise<void> {
    const result = await this.sendCommand('status', { repo: this.repo });
    void vscode.window.showInformationMessage(result.message || 'KKQM Backend status unknown');
  }
}
