import { Socket } from "node:net";

// Cover server-side requests (including SSR and SDKs) as well as the browser.
const connect = Socket.prototype.connect;
Socket.prototype.connect = function (...args) {
  const options = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host = typeof options === "object" ? options.host : args[1];
  if (
    typeof host === "string" &&
    !["localhost", "127.0.0.1", "::1"].includes(host)
  ) {
    throw new Error("Full-stack tests only allow loopback connections");
  }
  return connect.apply(this, args);
};
