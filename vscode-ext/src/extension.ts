import * as vscode from 'vscode';
import * as net from 'net';
import * as http from 'http';
import { PythonBridge } from './pythonBridge';

let bridge: PythonBridge | null = null;
let statusItem: vscode.StatusBarItem;

export function activate(context: vscode.ExtensionContext): void {
  console.log('KKQM Shadow Backend extension activated');

  statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusItem.text = '$(plug) KKQM: disconnected';
  statusItem.tooltip = 'KKQM Shadow Python Backend';
  statusItem.command = 'kkqm-shadow.connect';
  statusItem.show();

  const config = vscode.workspace.getConfiguration('kkqm-shadow');
  const port: number = config.get('backendPort', 8792);
  const repo: string = config.get('githubRepo', '4v2b2c65py-arch-JJ/vigilant-fiesta');
  const token: string = config.get('githubToken', '');

  bridge = new PythonBridge(port, repo, token, statusItem);

  context.subscriptions.push(
    vscode.commands.registerCommand('kkqm-shadow.connect', () => {
      void bridge!.connect();
    }),
    vscode.commands.registerCommand('kkqm-shadow.downloadRelease', async () => {
      const assetName = await vscode.window.showInputBox({
        prompt: 'Enter release asset filename (e.g. "KKQM Shadow Setup 1.0.0.exe")',
        placeHolder: 'KKQM Shadow Setup 1.0.0.exe',
      });
      if (!assetName) return;
      const result = await bridge!.downloadRelease(assetName);
      void vscode.window.showInformationMessage(result.message);
    }),
    vscode.commands.registerCommand('kkqm-shadow.autoCode', async () => {
      const prompt = await vscode.window.showInputBox({
        prompt: 'Describe the code work you want done',
        placeHolder: 'e.g. refactor the Presence beacon to include sector routing',
      });
      if (!prompt) return;
      const editor = vscode.window.activeTextEditor;
      const filePath = editor ? editor.document.uri.fsPath : '';
      const result = await bridge!.autoCode(prompt, filePath);
      void vscode.window.showInformationMessage(result.message);
      if (result.applied && filePath) {
        const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(filePath));
        await vscode.window.showTextDocument(doc);
      }
    }),
    vscode.commands.registerCommand('kkqm-shadow.status', () => {
      void bridge!.showStatus();
    }),
  );

  void bridge.connect();
}

export function deactivate(): void {
  if (bridge) {
    bridge.disconnect();
  }
}
