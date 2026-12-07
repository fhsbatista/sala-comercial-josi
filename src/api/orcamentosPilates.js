async function handleResponse(response) {
  if (response.status === 204) return null

  const body = await response.json().catch(() => ({}))

  if (!response.ok) {
    const error = new Error(body.error || 'Erro na requisição')
    error.fields = body.fields
    error.status = response.status
    throw error
  }

  return body.data
}

export async function listOrcamentosPilates() {
  const response = await fetch('/api/orcamentos-pilates')
  return handleResponse(response)
}

export async function getOrcamentoPilates(id) {
  const response = await fetch(`/api/orcamentos-pilates/${id}`)
  return handleResponse(response)
}

export async function createOrcamentoPilates({ nome, parametros }) {
  const response = await fetch('/api/orcamentos-pilates', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome, parametros }),
  })
  return handleResponse(response)
}

export async function updateOrcamentoPilates(id, { nome, parametros }) {
  const response = await fetch(`/api/orcamentos-pilates/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome, parametros }),
  })
  return handleResponse(response)
}

export async function deleteOrcamentoPilates(id) {
  const response = await fetch(`/api/orcamentos-pilates/${id}`, { method: 'DELETE' })
  return handleResponse(response)
}
