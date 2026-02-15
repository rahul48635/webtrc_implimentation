import WebSocket, { WebSocketServer } from "ws";

const wss = new WebSocketServer({ port: 8081 });

let senderSocket: null | WebSocket = null;
let receiverSocket: null | WebSocket = null;

wss.on("connection", (ws) => {
  console.log("Client connected");

  ws.on("message", (message) => {
    const data = JSON.parse(message.toString());

    // 1️⃣ Register roles
    if (data.type === "sender") {
      senderSocket = ws;
      console.log("Sender registered");
      return;
    }

    if (data.type === "receiver") {
      receiverSocket = ws;
      console.log("Receiver registered");
      return;
    }

    // 2️⃣ Offer → Receiver
    if (data.type === "createOffer") {
      if (ws !== senderSocket) return;

      receiverSocket?.send(
        JSON.stringify({
          type: "createOffer",
          sdp: data.sdp,
        }),
      );
      return;
    }

    // 3️⃣ Answer → Sender
    if (data.type === "createAnswer") {
      if (ws !== receiverSocket) return;

      senderSocket?.send(
        JSON.stringify({
          type: "createAnswer",
          sdp: data.sdp,
        }),
      );
      return;
    }

    // 4️⃣ ICE exchange (bi-directional)
    if (data.type === "iceCandidate") {
      if (ws === senderSocket) {
        receiverSocket?.send(
          JSON.stringify({
            type: "iceCandidate",
            candidate: data.candidate,
          }),
        );
      } else if (ws === receiverSocket) {
        senderSocket?.send(
          JSON.stringify({
            type: "iceCandidate",
            candidate: data.candidate,
          }),
        );
      }
    }
  });

  ws.on("close", () => {
    if (ws === senderSocket) senderSocket = null;
    if (ws === receiverSocket) receiverSocket = null;
    console.log("Client disconnected");
  });

  ws.on("error", (err) => {
    console.error("WebSocket error:", err.message);
  });
});

console.log("✅ WebSocket signaling server running on ws://localhost:8081");
