const { createApp } = require('./app');

const port = process.env.PORT || 3001;
const app = createApp();
app.locals.syncCity();
app.listen(port, () => console.log(`SeattleSocial is running on http://localhost:${port}`));
