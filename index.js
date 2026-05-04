const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');
const { Player } = require('discord-player');
const sqlite3 = require('sqlite3').verbose();
const express = require('express');

// Web server to keep the bot alive on some hosts
const app = express();
app.get('/', (req, res) => res.send('Bot is Running!'));
app.listen(process.env.PORT || 3000);

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
    ]
});

// Database for Leveling
const db = new sqlite3.Database('./levels.db');
db.run("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, xp INTEGER, level INTEGER)");

// Music Player
const player = new Player(client);

client.once('ready', () => {
    console.log(`✅ Logged in as ${client.user.tag}!`);
});

client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild) return;

    // --- LEVELING SYSTEM ---
    db.get("SELECT xp, level FROM users WHERE id = ?", [message.author.id], (err, row) => {
        let xp = row ? row.xp + 10 : 10;
        let level = row ? row.level : 1;
        let nextLevel = level * 100;

        if (xp >= nextLevel) {
            level++;
            message.reply(`⭐ Level Up! You are now level **${level}**!`);
        }
        db.run("INSERT OR REPLACE INTO users (id, xp, level) VALUES (?, ?, ?)", [message.author.id, xp, level]);
    });

    const args = message.content.split(' ');
    const command = args.shift().toLowerCase();

    // 1. Play Music
    if (command === '!play') {
        const query = args.join(' ');
        if (!query) return message.reply("Provide a song name!");
        const channel = message.member.voice.channel;
        if (!channel) return message.reply("Join a VC first!");
        
        try {
            const res = await player.search(query, { requestedBy: message.author });
            await player.play(channel, res.tracks[0]);
            message.reply(`🎵 Now playing: **${res.tracks[0].title}**`);
        } catch (e) {
            message.reply("Could not play that song.");
        }
    }

    // 2. Leaderboard
    if (command === '!leaderboard') {
        db.all("SELECT id, level FROM users ORDER BY level DESC LIMIT 10", [], (err, rows) => {
            const list = rows.map((r, i) => `${i + 1}. <@${r.id}> - Level ${r.level}`).join('\n');
            const embed = new EmbedBuilder()
                .setTitle("🏆 Top Users")
                .setDescription(list || "No data yet.")
                .setColor(0xFFA500);
            message.channel.send({ embeds: [embed] });
        });
    }

    // 3. Rate
    if (command === '!rate') {
        const target = message.mentions.users.first() || message.author;
        const nameScore = Math.floor(Math.random() * 11);
        const avatarScore = Math.floor(Math.random() * 11);
        const embed = new EmbedBuilder()
            .setTitle(`Rating for ${target.username}`)
            .addFields(
                { name: 'Name Score', value: `${nameScore}/10`, inline: true },
                { name: 'Avatar Score', value: `${avatarScore}/10`, inline: true }
            )
            .setThumbnail(target.displayAvatarURL());
        message.channel.send({ embeds: [embed] });
    }
});

// IMPORTANT: Do not change this. Set the "TOKEN" variable in your hosting panel.
client.login(process.env.TOKEN);
