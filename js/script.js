"use strict";


const GITHUB_TOKEN = "";


function updateProgress(curr, total, txt="") {
    const $progressBar = document.getElementById("progress-bar");
    const $progressText = document.getElementById("progress-text");
    const percent = (curr / total) * 100;
    $progressBar.value = percent;
    $progressText.innerHTML = `${curr}/${total} ${txt}`;
}
function doProgressTimer(n) {
    let counter = 0;
    updateProgress(counter, n, "Départ");
    const interval = setInterval(() => {
        counter++;
        if (counter < n) {
            updateProgress(counter, n);
        } else {
            updateProgress(n, n, "Fin");
            clearInterval(interval);
        }
    }, 1000);
}


async function checkLinkAlive(link) {
    const urlParts = link.url.match(/https:\/\/github\.com\/([^/]+)\/([^/]+)/);
    if (!urlParts) {
        link.status = "Invalid URL";
        return link;
    }

    const [, owner, repo] = urlParts;
    link.full_name = `${owner}/${repo}`;
    const apiUrl = `https://api.github.com/repos/${owner}/${repo}`;

    try {
        const response = await fetch(apiUrl, {
            method: 'GET',
            headers: {
                'Authorization': `token ${GITHUB_TOKEN}`
            }
        });
        const rateLimit = {
            limit: response.headers.get("X-RateLimit-Limit"),
            remaining: response.headers.get("X-RateLimit-Remaining"),
            reset: response.headers.get("X-RateLimit-Reset"),
        };
        console.log(`Ratelimit pour ${link.full_name}: ${rateLimit.remaining}/${rateLimit.limit} restantes. Reset: ${new Date(rateLimit.reset * 1000)}`);

        link.status = response.status;
        if (!response.ok) {
            link.rateLimitInfo = rateLimit;
            throw new Error(`Error (${response.status} ${response.statusText})`);
        }
        const data = await response.json();
        return link;
    } catch (err) {
        link.status = "Error";
        return link;
    }
}


function progressLinks(promises, total) {
    let counter = 0;
    return promises.map(promise =>
        promise.then(result => {
            counter++;
            updateProgress(counter, total);
            return result;
        })
    );
}


async function downloadAndCheck() {
    const $fileSelector = document.getElementById("file-selector");
    const $resultsDiv = document.getElementById("results");
    try {
        const response = await fetch(`data/${$fileSelector.value}`);
        if (!response.ok)
            throw new Error(`Error loading JSON (${response.status} ${response.statusText})`);

        const data = await response.json();
        const totalLinks = data.length;
        updateProgress(0, totalLinks, "<br>Starting...");

        const promises = data.map(link => checkLinkAlive(link));
        const progressPromises = progressLinks(promises, totalLinks);
        const results = await Promise.all(progressPromises);
        
        $resultsDiv.innerHTML = `
            <div class="content">
                ${results.map(link => `
                    ${link.status} | 
                    <a href="${link.url}" target="_blank">${link.full_name || 'N/A'}</a> | 
                    (${link.stars} stars) | 
                    ${(link.description || 'N/A').replace(/[<>]/g, match => ({'<': '&lt;', '>': '&gt;'})[match])}
                `).join('<br>')}
            </div>
        `;
    } catch (err) {
        $resultsDiv.innerHTML = `<p class="has-text-changer">Error (${err.message})</p>`;
    }
}
