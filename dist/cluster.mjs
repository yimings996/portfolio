// A deterministic model of three replicas. Each action represents a completed
// round. There are no pending entries or RPC timers in this illustration.
export function initialCluster() {
  return { leader: 1, term: 1, committed: 2, logs: [2, 2, 2], online: [true, true, true] };
}

export function step(cluster, action) {
  const { leader, term, committed, logs, online } = cluster;
  if (action === "reset") return initialCluster();
  if (action === "write") {
    if (leader === null) return cluster;
    return {
      ...cluster,
      committed: committed + 1,
      logs: logs.map((last, i) => (online[i] ? committed + 1 : last)),
    };
  }
  if (action === "fail") {
    if (leader === null) return cluster;
    const remaining = online.map((up, i) => up && i !== leader);
    const majority = remaining.filter(Boolean).length >= 2;
    return {
      ...cluster,
      online: remaining,
      leader: majority ? remaining.indexOf(true) : null,
      term: majority ? term + 1 : term,
    };
  }
  if (action === "restore") {
    // A surviving replica has the latest log in this failure sequence.
    return {
      ...cluster,
      leader: leader ?? online.indexOf(true),
      term: term + (leader === null ? 1 : 0),
      online: [true, true, true],
      logs: logs.map(() => committed),
    };
  }
  throw new Error("Unknown cluster action: " + action);
}
