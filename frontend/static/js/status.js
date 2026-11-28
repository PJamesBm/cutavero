const serverStatus = document.querySelector("#server-status");
const statusText = document.querySelector("#status-text");

async function checkServerStatus() {
  try {
    const response = await fetch(
      API_BASE_URL + "/api/health",
      {
        method: "GET",
        cache: "no-store",
        signal: AbortSignal.timeout(5000)
      }
    );

    if (!response.ok) {
      throw new Error("Server unavailable");
    }

    const data = await response.json();

    if (data.status !== "online") {
      throw new Error("Server offline");
    }

    serverStatus.classList.remove("offline");
    serverStatus.classList.add("online");

    statusText.textContent = "Server Online";

  } catch (error) {

    serverStatus.classList.remove("online");
    serverStatus.classList.add("offline");

    statusText.textContent = "Server Offline";
  }
}

// Check immediately when the website loads
checkServerStatus();

// Check again every 10 seconds
setInterval(checkServerStatus, 10000);
