package config

// JWTSecretLongitudMinimaRecomendadaBytes es el umbral por debajo del cual main.go registra
// una advertencia al arranque (sin imprimir el secreto). Alineado con buenas prácticas HS256 (~256 bits).
const JWTSecretLongitudMinimaRecomendadaBytes = 32
