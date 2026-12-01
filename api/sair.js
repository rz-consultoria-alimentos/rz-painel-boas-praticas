const { cookieSaida } = require("./_auth");
module.exports = (req, res) => {
  res.setHeader("Set-Cookie", cookieSaida());
  res.setHeader("Content-Type", "application/json");
  res.end("{}");
};
