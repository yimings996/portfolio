import { initialCluster, step } from "./cluster.mjs";
// A local illustration of committed entries and leader failover, not a Raft implementation.
(() => {
  const root = document.querySelector(".raft-demo");
  if (!root) return;
  const get = (name) => root.querySelector(".raft-" + name);
  const nodes = [...root.querySelectorAll(".raft-server")];
  const wires = [...get("wires").querySelectorAll("path")];
  const hint = get("state").textContent;
  let cluster = initialCluster();

  function render(message, previous = cluster) {
    const { leader, term, committed, online, logs } = cluster;
    get("term").textContent = "Term " + term;
    nodes.forEach((node, i) => {
      const active = leader === i;
      node.classList.toggle("raft-leader", active);
      node.classList.toggle("raft-offline", !online[i]);
      node.querySelector("span").textContent = !online[i]
        ? "Offline"
        : active
          ? "Leader"
          : "Follower";
      const advanced = previous.logs[i] < logs[i];
      const end = logs[i];
      const log = node.querySelector(".raft-log");
      const start = Math.max(1, end - 3);
      log.replaceChildren();
      for (let n = start; n < start + 4; n++) {
        const cell = document.createElement("b");
        if (n <= end) cell.textContent = String(n);
        if (n === end && advanced) cell.className = "raft-new";
        log.appendChild(cell);
      }
    });
    // Each path connects a follower to the current leader's column.
    const from = leader === null ? 1 : leader;
    const others = [0, 1, 2].filter((i) => i !== from);
    wires.forEach((wire, index) => {
      const to = others[index];
      const x = 50 + 100 * from;
      const y = 50 + 100 * to;
      const bend = Math.sign(y - x) * 9;
      const h = Math.abs(y - x) > 100 ? 5 : from === 1 ? 10 : 21;
      wire.setAttribute(
        "d",
        `M${x} 45V${h + 9}Q${x} ${h} ${x + bend} ${h}H${y - bend}Q${y} ${h} ${y} ${h + 9}V45`,
      );
      wire.classList.toggle("raft-silent", leader === null || !online[to]);
    });
    get("write").disabled = get("fail").disabled = leader === null;
    get("restore").disabled = online.every(Boolean);
    get("state").textContent = message;
  }

  function act(action) {
    const previous = cluster;
    cluster = step(cluster, action);
    const { leader, online, committed } = cluster;
    const messages = {
      reset: hint,
      write: `Value ${committed} committed on ${online.filter(Boolean).length} nodes.`,
      fail:
        leader === null
          ? "No quorum. Restore the cluster to resume writes."
          : `Node ${leader + 1} won the election. Writes can continue.`,
      restore: "All three nodes are online and their logs match.",
    };
    render(messages[action], previous);
  }
  for (const action of ["write", "fail", "restore", "reset"]) {
    get(action).addEventListener("click", () => act(action));
  }
  render(hint);
  get("actions").hidden = get("reset").hidden = false;
})();
