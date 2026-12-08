"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("workloomDesktopSetup", {
  status: () => ipcRenderer.invoke("orca-desktop:setup-status"),
  create: (input) => ipcRenderer.invoke("orca-desktop:setup-create", input),
});
