function getContainerName (name: string, parts: string[]): string {
  const lead = parts.slice(0, -1)
  if (name === 'default') {
    return lead.join('.')
  }
  return [name].concat(lead).join('.')
}

function getKey (parts: string[]): string {
  return parts.slice(-1)[0]
}

export { getContainerName, getKey }
