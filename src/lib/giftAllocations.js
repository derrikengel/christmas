export function evenSplit(cost, count) {
  if (cost === null || cost === undefined) {
    return Array(count).fill(null)
  }
  const totalCents = Math.round(cost * 100)
  const shareCents = Math.floor(totalCents / count)
  return Array(count).fill(shareCents / 100)
}

export function allocationsWithinTolerance(allocations, cost) {
  if (cost === null || cost === undefined) {
    return true
  }
  const sumCents = allocations.reduce((sum, allocation) => sum + Math.round((allocation ?? 0) * 100), 0)
  const costCents = Math.round(cost * 100)
  return Math.abs(sumCents - costCents) <= allocations.length
}
