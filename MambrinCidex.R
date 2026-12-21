# MambrinCidex | mortalidad observada y corrección de Abbott.
# R base, sin instalar paquetes ni conectarse a la aplicación.
# Uso: Rscript MambrinCidex.R "mambrincidex-lecturas.csv" "resultados_mambrincidex"
# También acepta el CSV «TagoLab» de Estadísticas de MambrinCidex.
# Demostración sin datos reales: Rscript MambrinCidex.R --demo "demo_mambrincidex"
# En RStudio: source("MambrinCidex.R"); analizar_mambrincidex("mambrincidex-lecturas.csv")
# Analiza solo las filas EXPORTADAS: si había filtros, no inventa las lecturas omitidas.

analizar_mambrincidex <- function(archivo, salida = if (identical(archivo, "--demo"))
                                 "demo_mambrincidex" else "resultados_mambrincidex") {
  stopifnot(is.character(archivo), length(archivo) == 1L, !is.na(archivo),
            is.character(salida), length(salida) == 1L, !is.na(salida))
  demo <- identical(archivo, "--demo")
  fallar <- function(...) stop(..., call. = FALSE)
  norma <- function(x) gsub("[^a-z0-9]+", "", tolower(iconv(x, to = "ASCII//TRANSLIT", sub = "")))
  obligatorias <- c("tratamiento", "maceta", "vivos", "muertos", "noencontrados")
  if (demo) {
    raw <- expand.grid(Maceta = 1:5, Ronda = c("Día 1 · 18:00", "Día 1 · 20:00", "Día 2 · 18:00"),
                       Tratamiento = c("Testigo", "Tratamiento A"), stringsAsFactors = FALSE)
    raw$Horas_desde_primera <- c(0, 2, 24)[match(raw$Ronda, unique(raw$Ronda))]
    raw$Unidad <- paste(raw$Tratamiento, raw$Maceta, sep = "-")
    raw$Muertos <- ifelse(raw$Tratamiento == "Testigo", as.integer(raw$Maceta == 5 & raw$Horas_desde_primera == 24),
                           pmin(4, floor(raw$Horas_desde_primera / 8) + (raw$Maceta %% 2)))
    raw$No_encontrados <- as.integer(raw$Maceta == 1 & raw$Horas_desde_primera == 2)
    raw$Vivos <- 5L - raw$Muertos - raw$No_encontrados
    raw$Ensayo <- "DEMOSTRACIÓN FICTICIA"
  } else {
    if (!file.exists(archivo)) fallar("No se encontró el CSV: ", archivo)
    # Elegimos el separador por nombres, no por comas que aparezcan en notas entre comillas.
    lectura <- function(sep, nrows = -1L) read.table(
      archivo, header = TRUE, sep = sep, quote = '"', comment.char = "", colClasses = "character",
      check.names = FALSE, fileEncoding = "UTF-8-BOM", na.strings = c("", "NA"),
      stringsAsFactors = FALSE, row.names = NULL, nrows = nrows, fill = FALSE
    )
    opciones <- c(";", ",", "\t")
    encaja <- vapply(opciones, function(s) {
      x <- tryCatch(suppressWarnings(lectura(s, 0L)), error = function(e) NULL)
      all(obligatorias %in% norma(names(x)))
    }, logical(1))
    if (sum(encaja) != 1L) fallar("Usá el CSV de Lecturas o el CSV para TagoLab de MambrinCidex. ",
      "No se identificaron las columnas Tratamiento, Maceta, Vivos, Muertos y No_encontrados.")
    raw <- lectura(opciones[encaja])
  }
  if (!nrow(raw)) fallar("El CSV no tiene lecturas.")
  names(raw) <- norma(names(raw))
  if (anyDuplicated(names(raw))) fallar("Hay columnas repetidas después de normalizar los encabezados.")
  n <- nrow(raw)
  col <- function(key, pred = NA_character_) {
    if (key %in% names(raw)) trimws(as.character(raw[[key]])) else rep(pred, n)
  }
  sin <- function(x) is.na(x) | x == ""
  num <- function(x) suppressWarnings(as.numeric(sub(",", ".", x, fixed = TRUE)))
  entero <- function(x, min, max) is.finite(x) & x == floor(x) & x >= min & x <= max

  m <- data.frame(Ensayo = col("ensayo"), Repeticion = col("repeticion"), Tratamiento = col("tratamiento"),
                  Maceta = num(col("maceta")), Vivos = num(col("vivos")), Muertos = num(col("muertos")),
                  No_encontrados = num(col("noencontrados")), stringsAsFactors = FALSE)
  for (nombre in c("Ensayo", "Repeticion")) {
    if (any(sin(m[[nombre]])) && any(!sin(m[[nombre]])))
      fallar("La columna ", nombre, " está completa solo en parte. No se pueden separar las series con seguridad.")
    m[[nombre]][sin(m[[nombre]])] <- "Sin identificar"
  }
  if (any(sin(m$Tratamiento))) fallar("Hay lecturas sin tratamiento.")
  if (any(!entero(m$Maceta, 1, 5))) fallar("Maceta debe ser un número entero entre 1 y 5.")
  for (nombre in c("Vivos", "Muertos", "No_encontrados")) {
    if (any(!entero(m[[nombre]], 0, 5))) fallar(nombre, ": se esperan enteros entre 0 y 5 sin datos faltantes.")
  }
  incompletas <- m$Vivos + m$Muertos + m$No_encontrados != 5
  if (any(incompletas)) fallar("Los tres conteos deben sumar 5 por lectura. Revisá filas de datos: ",
    paste(head(which(incompletas), 12), collapse = ", "),
    ". Los insectos extra anotados aparte no ingresan al análisis.")

  m$Encontrados <- m$Vivos + m$Muertos
  m$Mortalidad_observada_pct <- ifelse(m$Encontrados > 0, 100 * m$Muertos / m$Encontrados, NA_real_)
  posibles <- c("enplanta", "fuera", "ubicnoanotada")
  hay_ubic <- all(posibles %in% names(raw))
  if (hay_ubic) {
    ubic <- lapply(posibles, function(k) num(col(k)))
    conocidas <- Reduce("&", lapply(ubic, function(x) entero(x, 0, 5)))
    if (any(conocidas & Reduce("+", ubic) != m$Vivos, na.rm = TRUE))
      warning("En algunas lecturas las ubicaciones no suman todos los vivos; no se usan para calcular mortalidad.")
  }

  # Los tiempos modernos usan día previsto + hora, no la hora efectiva de guardado.
  # Lecturas antiguas usan minutos transcurridos: conservamos esa escala por separado.
  if (all(c("horasdesdeprimera", "ronda") %in% names(raw))) {
    m$Minuto <- round(60 * num(col("horasdesdeprimera")), 6)
    m$Escala <- "TagoLab"
    m$Ronda <- col("ronda")
    if (any(!is.finite(m$Minuto) | m$Minuto < 0 | sin(m$Ronda)))
      fallar("CSV TagoLab: hay rondas vacías u horas inválidas.")
  } else if (all(c("dia", "hora") %in% names(raw)) || "tiempotranscurridominlegado" %in% names(raw)) {
    dia <- num(col("dia")); hh <- col("hora")
    hora_valida <- !is.na(hh) & grepl("^[0-9]{1,2}:[0-9]{2}$", hh)
    h <- num(sub(":.*$", "", hh)); mi <- num(sub("^.*:", "", hh))
    reloj <- entero(dia, 1, 100000) & hora_valida & entero(h, 0, 23) & entero(mi, 0, 59)
    antiguo <- num(col("tiempotranscurridominlegado"))
    legado <- sin(col("dia")) & sin(hh) & is.finite(antiguo) & antiguo >= 0
    if (any(!reloj & !legado)) fallar("Ronda inválida: revisá Día (entero positivo) y Hora (HH:MM) ",
      "o los minutos legados. Filas de datos: ", paste(head(which(!reloj & !legado), 12), collapse = ", "))
    m$Minuto <- ifelse(reloj, (dia - 1) * 1440 + h * 60 + mi, antiguo)
    m$Escala <- ifelse(reloj, "Día y hora previstos", "Minutos legados")
    etiquetas <- paste("Día", dia, "·", ifelse(reloj, sprintf("%02d:%02d", as.integer(h), as.integer(mi)), ""))
    m$Ronda <- ifelse(reloj, etiquetas, paste(antiguo, "min"))
  } else {
    fallar("Faltan las columnas Dia/Hora de Lecturas o Ronda/Horas_desde_primera del CSV para TagoLab.")
  }
  clave_pot <- c("Ensayo", "Repeticion", "Escala", "Tratamiento", "Maceta", "Minuto")
  if (anyDuplicated(m[clave_pot]))
    fallar("Se repite una maceta en la misma ronda, ensayo, repetición y tratamiento. Revisá duplicados antes del análisis.")
  series <- c("Ensayo", "Repeticion", "Escala")
  idserie <- interaction(m[series], drop = TRUE, lex.order = TRUE)
  m$Horas_desde_primera_exportada <- ave(m$Minuto, idserie, FUN = function(t) (t - min(t)) / 60)
  etiquetas <- unique(m[c(series, "Minuto", "Ronda", "Horas_desde_primera_exportada")])
  clave_ronda <- c(series, "Minuto")
  if (anyDuplicated(etiquetas[clave_ronda]))
    fallar("Hay más de una etiqueta de ronda para la misma hora. Revisá el origen antes de combinar.")

  claves <- c(series, "Tratamiento", "Minuto")
  m$Macetas <- 1L
  conteo <- aggregate(m[c("Macetas", "Vivos", "Muertos", "No_encontrados", "Encontrados")], m[claves], sum)
  rondas <- lapply(split(m, idserie), function(s) {
    g <- expand.grid(Tratamiento = unique(s$Tratamiento), Minuto = sort(unique(s$Minuto)),
                     stringsAsFactors = FALSE)
    cbind(s[rep(1L, nrow(g)), series, drop = FALSE], g)
  })
  rondas <- do.call(rbind, rondas)
  res <- merge(rondas, conteo, by = claves, all.x = TRUE, sort = FALSE)
  res <- merge(res, etiquetas, by = clave_ronda, sort = FALSE)
  # Sin lectura: su cobertura es 0; los conteos biológicos y el porcentaje siguen como NA.
  res$Macetas[is.na(res$Macetas)] <- 0L
  res$Macetas_sin_lectura <- 5L - res$Macetas
  res$Cobertura_macetas_pct <- 20 * res$Macetas
  res$Mortalidad_observada_pct <- ifelse(!is.na(res$Encontrados) & res$Encontrados > 0,
                                        100 * res$Muertos / res$Encontrados, NA_real_)
  control <- function(x) grepl("^(?:[0-9]+[ .):_-]*)?(?:testigo|control)(?:$|[ _(-])",
                                 tolower(x), perl = TRUE)
  # Abbott (1925). Las claves impiden usar el testigo de otra serie o ronda.
  corregir_abbott <- function(datos, claves, es_testigo, muertos, evaluados) {
    testigo <- datos[es_testigo, claves, drop=FALSE]
    testigo$muertos_testigo <- muertos[es_testigo]
    testigo$n_testigo <- evaluados[es_testigo]
    emparejar <- datos[claves]
    emparejar$orden_abbott <- seq_len(nrow(datos))
    if (nrow(testigo)) {
      testigo <- aggregate(testigo[c("muertos_testigo","n_testigo")], testigo[claves],
                           function(x) if (all(is.na(x))) NA_real_ else sum(x, na.rm=TRUE))
      emparejar <- merge(emparejar, testigo, by=claves, all.x=TRUE, sort=FALSE)
      emparejar <- emparejar[order(emparejar$orden_abbott), ]
    } else {
      emparejar$muertos_testigo <- NA_real_
      emparejar$n_testigo <- NA_real_
    }
    nt <- emparejar$n_testigo
    pc <- ifelse(!is.na(nt) & nt > 0, emparejar$muertos_testigo / nt, NA_real_)
    pt <- ifelse(!is.na(evaluados) & evaluados > 0, muertos / evaluados, NA_real_)
    valor <- rep(NA_real_, nrow(datos))
    validos <- !es_testigo & !is.na(pt) & !is.na(pc) & pc < 1
    valor[validos] <- 100 * (pt[validos] - pc[validos]) / (1 - pc[validos])
    datos$Testigo_evaluados <- nt
    datos$Mortalidad_testigo_pct <- round(100 * pc, 2)
    datos$Mortalidad_Abbott_pct <- round(valor, 2)
    datos$Estado_Abbott <- ifelse(es_testigo, "Testigo",
      ifelse(is.na(pt), "Sin evaluados en el tratamiento",
      ifelse(is.na(pc), "Sin evaluados en el testigo de esta ronda",
      ifelse(pc == 1, "Testigo con 100% de mortalidad",
      ifelse(valor < 0, "Mortalidad menor que la del testigo", "Calculado")))))
    datos
  }
  res <- corregir_abbott(res, c(series, "Minuto"), control(res$Tratamiento), res$Muertos, res$Encontrados)
  numero <- function(x) suppressWarnings(ifelse(grepl("^[0-9]+", x),
                      as.integer(sub("^([0-9]+).*$", "\\1", x)), Inf))
  ord <- do.call(order, c(res[series], list(res$Minuto, !control(res$Tratamiento), numero(res$Tratamiento), res$Tratamiento)))
  res <- res[ord, c(series, "Ronda", "Horas_desde_primera_exportada", "Tratamiento",
                   "Macetas", "Macetas_sin_lectura", "Cobertura_macetas_pct", "Vivos",
                   "Muertos", "No_encontrados", "Encontrados", "Mortalidad_observada_pct",
                   "Testigo_evaluados", "Mortalidad_testigo_pct", "Mortalidad_Abbott_pct", "Estado_Abbott")]
  faltan_testigo <- vapply(split(m$Tratamiento, idserie), function(x) !any(control(x)), logical(1))
  if (any(faltan_testigo)) warning("Al menos una serie no tiene testigo identificable en el archivo. No se inventó.")
  if (!dir.exists(salida) && !dir.create(salida, recursive = TRUE)) fallar("No se pudo crear la carpeta ", salida)
  guardar <- function(d, nombre) {
    # Preserva comas decimales de Excel en español y evita interpretar texto como fórmula.
    for (k in names(d)) if (is.character(d[[k]])) {
      peligro <- !is.na(d[[k]]) & grepl("^[[:space:]]*[=+@-]", d[[k]])
      d[[k]][peligro] <- paste0("'", d[[k]][peligro])
    }
    write.csv2(d, file.path(salida, nombre), row.names = FALSE, fileEncoding = "UTF-8", na = "")
  }
  guardar(res, "resumen_por_ronda.csv")
  guardar(m[setdiff(names(m), c("Minuto", "Macetas"))], "lecturas_por_maceta.csv")

  dibujar <- function(corregida = FALSE) {
    archivo <- if (corregida) "abbott_por_ronda.pdf" else "mortalidad_por_ronda.pdf"
    columna <- if (corregida) "Mortalidad_Abbott_pct" else "Mortalidad_observada_pct"
    pdf(file.path(salida, archivo), width = 10, height = 6, onefile = TRUE)
    on.exit(dev.off(), add = TRUE)
    for (g in split(res, interaction(res[series], drop = TRUE, lex.order = TRUE))) {
      tr <- unique(g$Tratamiento); tr <- tr[order(!control(tr), numero(tr), tr)]
      if (corregida) tr <- tr[!control(tr)]
      colors <- setNames(hcl.colors(length(tr), "Dark 3"), tr)
      colors[control(tr)] <- "black"
      par(mar = c(5.6, 4.6, 4, 1.1))
      x <- sort(unique(g$Horas_desde_primera_exportada))
      plot(range(x) + if (length(x) == 1L) c(-.5, .5) else c(0, 0),
           range(c(0, 100, g[[columna]]), na.rm=TRUE), type = "n", xlab = "Horas desde la primera lectura exportada",
           ylab = if (corregida) "Mortalidad corregida (Abbott, %)" else "Mortalidad entre encontrados (%)",
           main = paste(g$Ensayo[1], "· Repetición", g$Repeticion[1]),
           sub = g$Escala[1])
      if (corregida && !any(is.finite(g[[columna]]))) {
        mtext("Sin correcciones válidas. Consultá Estado_Abbott.", side=1, line=3.8)
        next
      }
      grid(nx = NA, ny = NULL, col = "gray85")
      for (i in seq_along(tr)) {
        t <- tr[i]
        z <- g[g$Tratamiento == t, ]
        yy <- z[[columna]][match(x, z$Horas_desde_primera_exportada)]
        lines(x, yy, col = colors[t], lwd = if (control(t)) 2.5 else 1.6, type = "b", pch = 16,
              lty = if (control(t)) 2 else 1)
      }
      legend("topleft", legend = tr, col = colors[tr], lty = ifelse(control(tr), 2, 1),
             lwd = 2, ncol = if (length(tr) > 8) 2 else 1, cex = if (length(tr) > 14) .63 else .77,
             bg = grDevices::adjustcolor("white", alpha.f = .90))
    }
  }
  dibujar()
  dibujar(TRUE)
  writeLines(c(
    if (demo) "DEMOSTRACIÓN CON DATOS FICTICIOS" else "MambrinCidex | Datos exportados",
    paste("Lecturas (maceta × ronda):", nrow(m)),
    "Mortalidad observada = 100 × muertos / (vivos + muertos); los no encontrados se informan aparte.",
    "Abbott (%) = 100 × (mortalidad del tratamiento − mortalidad del testigo) / (100 − mortalidad del testigo), con mortalidades expresadas en porcentaje.",
    "Abbott usa el testigo de la misma ronda y serie. El CSV conserva los valores negativos y marca los casos no calculables.",
    "No equivale a mortalidad acumulada ni permite estimar tiempo individual hasta la muerte.",
    "Una ronda sin encontrados no equivale a 0% de mortalidad. Los casilleros vacíos representan NA.",
    "Cada maceta puede reaparecer en varias rondas: no es una réplica independiente nueva.",
    "No se mezclan ensayos, repeticiones ni escalas de tiempo distintas.",
    "Cobertura calculada sobre cinco macetas por tratamiento. Una ronda no exportada no se inventa.",
    "Las horas del gráfico se cuentan desde la primera lectura que aparece en el CSV de cada serie."
  ), file.path(salida, "LEEME_resultados.txt"), useBytes = TRUE)
  cat("Analizadas", nrow(m), "lecturas. Resultados:", normalizePath(salida), "\n")
  invisible(list(resumen = res, lecturas = m, salida = normalizePath(salida)))
}

if (sys.nframe() == 0L) {
  argumentos <- commandArgs(trailingOnly = TRUE)
  if (!length(argumentos) || argumentos[1] %in% c("-h", "--help")) {
    cat("Uso: Rscript MambrinCidex.R <archivo.csv | --demo> [carpeta_salida]\n")
    if (!length(argumentos)) stop("Indicá un CSV o --demo.", call. = FALSE)
  } else {
    if (length(argumentos) > 2L) stop("Pasá solo el CSV y, opcionalmente, una carpeta de salida.", call. = FALSE)
    if (length(argumentos) == 2L) analizar_mambrincidex(argumentos[1], argumentos[2])
    else analizar_mambrincidex(argumentos[1])
  }
}
