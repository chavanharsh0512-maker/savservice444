(function (global) {
  var config = {
    whatsapp: "919373303148",
    phone: "+919373303148",
    email: "savservice444@gmail.com",
    address: "29 Gangdi Pada Dhaniv Rd, near Anganwadi, Gangde Pada, Vasai East, Dhaniv, Dhaniv Baug, Nalasopara East, Vasai-Virar, Maharashtra 401208, India",
    serviceAreas: "All over Mumbai",
    hours: "24/7"
  };

  global.SAV_DEFAULT_CONFIG = config;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = config;
  }
})(globalThis);
