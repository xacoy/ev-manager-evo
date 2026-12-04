# Servidor web local para agregar usuarios a grupos de impresoras (EDUCACION).
# Ejecuta este script (o el lanzador Agregar-UsuarioAGrupo.bat): pide las credenciales
# de administrador una sola vez y se abrirá automáticamente en el navegador.
# Para detenerlo, pulsa "Cerrar" en la web, cierra esta ventana o pulsa Ctrl+C.

$ErrorActionPreference = 'Stop'
$puerto = 8081   # 8080 lo usa el buscador de usuarios; así pueden convivir
$urlBase = "http://localhost:$puerto/"
$SearchBaseGrupo = "LDAP://OU=EDUCACION,OU=AREAS,DC=gobcan,DC=net"
$DomainRoot      = "LDAP://DC=gobcan,DC=net"
$RutaHtml        = Join-Path $PSScriptRoot 'Agregar-UsuarioAGrupo.html'

Add-Type -AssemblyName System.DirectoryServices

if (-not (Test-Path $RutaHtml)) {
    Write-Host "No se encuentra el fichero $RutaHtml" -ForegroundColor Red
    exit 1
}

# ---------------------------------------------------------------- utilidades

function ConvertTo-LdapFiltro([string]$Texto) {
    return $Texto.Replace('\', '\5c').Replace('*', '\2a').Replace('(', '\28').Replace(')', '\29').Replace([string][char]0, '\00')
}

function Get-Prop($Resultado, [string]$Nombre) {
    $v = $Resultado.Properties[$Nombre]
    if ($v -and $v.Count -gt 0) { return [string]$v[0] }
    return ''
}

function Get-OUdeDN([string]$DN) {
    return ($DN -replace '^.*?(?<!\\),', '')
}

# ------------------------------------------------------------- credenciales

function Solicitar-Credenciales {
    for ($i = 1; $i -le 3; $i++) {
        $u = Read-Host "Introduce el usuario administrador (ej. GOBCAN\usuario o usuario@gobcan.net)"
        if ([string]::IsNullOrWhiteSpace($u)) {
            Write-Warning "El usuario administrador no puede estar vacio."
            continue
        }
        $secure = Read-Host -AsSecureString "Introduce la contraseña para $u"
        $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
        try { $p = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr) }
        finally { if ($bstr -ne [IntPtr]::Zero) { [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) } }

        try {
            $raiz = New-Object System.DirectoryServices.DirectoryEntry($DomainRoot, $u, $p)
            $null = $raiz.NativeObject   # fuerza la autenticacion
            return @{ Usuario = $u; Pass = $p }
        }
        catch {
            Write-Warning "No se pudo autenticar: $($_.Exception.Message)"
        }
    }
    return $null
}

# ---------------------------------------------------------------- consultas AD

function Find-Grupo([string]$Nombre) {
    # Devuelve @{ Entry; DN; Error }
    $raiz = New-Object System.DirectoryServices.DirectoryEntry($SearchBaseGrupo, $script:Cred.Usuario, $script:Cred.Pass)
    $s = New-Object System.DirectoryServices.DirectorySearcher($raiz)
    $s.Filter = "(&(objectClass=group)(cn=$(ConvertTo-LdapFiltro $Nombre)))"
    $encontrados = @($s.FindAll())

    if ($encontrados.Count -eq 0) {
        return @{ Entry = $null; DN = ''; Error = "No se encontro el grupo '$Nombre' en EDUCACION." }
    }
    if ($encontrados.Count -gt 1) {
        $dns = ($encontrados | ForEach-Object { Get-Prop $_ 'distinguishedname' }) -join ' | '
        return @{ Entry = $null; DN = ''; Error = "Hay varios grupos con el nombre '$Nombre': $dns" }
    }
    return @{ Entry = $encontrados[0].GetDirectoryEntry(); DN = (Get-Prop $encontrados[0] 'distinguishedname'); Error = '' }
}

function Find-Usuario([string]$Sam) {
    $raiz = New-Object System.DirectoryServices.DirectoryEntry($DomainRoot, $script:Cred.Usuario, $script:Cred.Pass)
    $s = New-Object System.DirectoryServices.DirectorySearcher($raiz)
    $s.Filter = "(&(objectCategory=person)(objectClass=user)(sAMAccountName=$(ConvertTo-LdapFiltro $Sam)))"
    foreach ($p in 'distinguishedname', 'displayname', 'cn', 'comment', 'description') { $null = $s.PropertiesToLoad.Add($p) }
    return $s.FindOne()
}

function Split-Usuarios($Texto) {
    return @(([string]$Texto) -split '[,;\s]+' | Where-Object { $_ } | Select-Object -Unique)
}

# ---------------------------------------------------------------- endpoints

function Invoke-Comprobar($Datos) {
    $grupo = Find-Grupo ([string]$Datos.grupo)
    $res = [ordered]@{
        Grupo           = [string]$Datos.grupo
        GrupoEncontrado = ($null -ne $grupo.Entry)
        GrupoDN         = $grupo.DN
        Error           = $grupo.Error
        Usuarios        = @()
    }
    if (-not $grupo.Entry) { return $res }

    $miembros = @($grupo.Entry.Properties['member'])
    $lista = @()
    foreach ($sam in (Split-Usuarios $Datos.usuarios)) {
        $item = [ordered]@{
            Usuario = $sam; Encontrado = $false; EnBaja = $false; NombreCompleto = ''; Comentario = ''
            OU = ''; YaMiembro = $false; Error = ''
        }
        try {
            $u = Find-Usuario $sam
            if ($u) {
                $dn = Get-Prop $u 'distinguishedname'
                $item.Encontrado     = $true
                $item.NombreCompleto = $(if (Get-Prop $u 'displayname') { Get-Prop $u 'displayname' } else { Get-Prop $u 'cn' })
                $item.Comentario     = $(if (Get-Prop $u 'comment') { Get-Prop $u 'comment' } else { Get-Prop $u 'description' })
                $item.OU             = Get-OUdeDN $dn
                $item.EnBaja         = ($item.Comentario.StartsWith('-'))   # DNI con prefijo '-' = baja
                $item.YaMiembro      = ($miembros -contains $dn)
            }
        }
        catch { $item.Error = $_.Exception.Message }
        $lista += , $item
    }
    $res.Usuarios = $lista
    return $res
}

function Invoke-Agregar($Datos) {
    $grupo = Find-Grupo ([string]$Datos.grupo)
    $lista = @()
    foreach ($sam in (Split-Usuarios $Datos.usuarios)) {
        $item = [ordered]@{ Usuario = $sam; Ok = $false; Mensaje = '' }
        if (-not $grupo.Entry) { $item.Mensaje = $grupo.Error; $lista += , $item; continue }
        try {
            $u = Find-Usuario $sam
            if (-not $u) {
                $item.Mensaje = "No se encontro el usuario '$sam' en el dominio."
            }
            else {
                $dn = Get-Prop $u 'distinguishedname'
                if (@($grupo.Entry.Properties['member']) -contains $dn) {
                    $item.Ok = $true
                    $item.Mensaje = "'$sam' ya era miembro de '$($Datos.grupo)'."
                }
                else {
                    $null = $grupo.Entry.Properties['member'].Add($dn)
                    $grupo.Entry.CommitChanges()
                    $grupo.Entry.RefreshCache()
                    $item.Ok = $true
                    $item.Mensaje = "'$sam' agregado correctamente a '$($Datos.grupo)'."
                }
            }
        }
        catch { $item.Mensaje = $_.Exception.Message }
        $lista += , $item
    }
    return , $lista
}

# ---------------------------------------------------------------- servidor HTTP

$script:Cred = Solicitar-Credenciales
if (-not $script:Cred) {
    Write-Host "No se pudo autenticar. Saliendo." -ForegroundColor Red
    exit 1
}

# Token por sesión: evita que otra página abierta en el navegador use el servidor
$token = [guid]::NewGuid().ToString('N')

function Send-Bytes($response, [byte[]]$bytes, [string]$tipo) {
    $response.ContentType = $tipo
    $response.ContentLength64 = $bytes.Length
    $response.OutputStream.Write($bytes, 0, $bytes.Length)
}

function Send-Json($response, $objeto) {
    $json = ConvertTo-Json -InputObject $objeto -Depth 6 -Compress
    Send-Bytes $response ([System.Text.Encoding]::UTF8.GetBytes($json)) "application/json; charset=utf-8"
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($urlBase)

try {
    $listener.Start()
}
catch {
    Write-Host "No se pudo iniciar el servidor en $urlBase : $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

Write-Host "Servidor iniciado en $urlBase" -ForegroundColor Green
Write-Host "Pulsa 'Cerrar' en la web, cierra esta ventana o pulsa Ctrl+C para detenerlo." -ForegroundColor Green
Start-Process $urlBase

try {
    $seguir = $true
    while ($seguir -and $listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        $response.KeepAlive = $false

        try {
            $ruta = $request.Url.AbsolutePath
            if ($ruta -eq "/" -and $request.HttpMethod -eq "GET") {
                $html = (Get-Content -Path $RutaHtml -Raw -Encoding UTF8).Replace('__TOKEN__', $token)
                Send-Bytes $response ([System.Text.Encoding]::UTF8.GetBytes($html)) "text/html; charset=utf-8"
            }
            elseif ($ruta.StartsWith("/api/") -and $request.HttpMethod -eq "POST") {
                if ($request.Headers['X-Token'] -ne $token) {
                    $response.StatusCode = 403
                    Send-Json $response @{ Error = 'Token no válido' }
                    continue
                }
                $reader = New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)
                $datos = $reader.ReadToEnd() | ConvertFrom-Json
                $reader.Close()

                switch ($ruta) {
                    "/api/comprobar" { Send-Json $response (Invoke-Comprobar $datos) }
                    "/api/agregar"   { Send-Json $response (Invoke-Agregar $datos) }
                    "/api/salir"     { Send-Json $response @{ Ok = $true }; $seguir = $false }
                    default          { $response.StatusCode = 404; Send-Json $response @{ Error = 'Ruta desconocida' } }
                }
            }
            else {
                $response.StatusCode = 404
                Send-Bytes $response ([System.Text.Encoding]::UTF8.GetBytes("No encontrado")) "text/plain; charset=utf-8"
            }
        }
        catch {
            Write-Host "Error al atender la petición: $($_.Exception.Message)" -ForegroundColor Red
            try {
                $response.StatusCode = 500
                Send-Json $response @{ Error = $_.Exception.Message }
            }
            catch {}
        }
        finally {
            $response.OutputStream.Close()
        }
    }
}
finally {
    $listener.Stop()
    $listener.Close()
    $script:Cred = $null
}
Write-Host "Servidor detenido."
