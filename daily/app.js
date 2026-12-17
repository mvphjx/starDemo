var DATA_BASE = '../eCharts/mine/';
var FILE_NAMES = ['data.txt', 'data2023.txt', 'data2024.txt', 'data2025.txt', 'data2026.txt', 'data2027.txt'];
var YEARS = ['2023', '2024', '2025', '2026', '2027'];

var datetimeArray = [];
var hourlyData = {};
var monthlyData = {};
var daylyData = {};
var dayDetails = {};

var charts = {};

function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
}

// 与 init.js 的 initEcharts 同一口径；日期键补零，便于时间轴解析
function aggregate() {
    datetimeArray.forEach(function (date) {
        var year = date.year();
        var month = pad2(date.month() + 1);
        var day = pad2(date.date());
        var hour = date.hour();
        var minutes = date.minute();
        var seconds = date.second();
        var monthKey = year + '-' + month;
        var calendarKey = year + '-' + month + '-' + day;

        monthlyData[monthKey] = (monthlyData[monthKey] || 0) + 1;
        if (minutes !== 0 || seconds !== 0 || hour !== 0) {
            hourlyData[hour] = (hourlyData[hour] || 0) + 1;
        }
        daylyData[calendarKey] = (daylyData[calendarKey] || 0) + 1;
        if (!dayDetails[calendarKey]) {
            dayDetails[calendarKey] = [];
        }
        dayDetails[calendarKey].push(date.format('HH:mm:ss'));
    });
}

function chartOf(id) {
    if (!charts[id]) {
        charts[id] = echarts.init(document.getElementById(id));
    }
    return charts[id];
}

function lastOf(arr) {
    return arr[arr.length - 1];
}

function prevOf(arr) {
    return arr[arr.length - 2];
}

// 期望值：日均 1/7 次（约 7 天 1 次）；合格值：日均 0.5 次
// 次数越低越好；48 小时内至多 1 次
var EXPECTED_PER_DAY = 1 / 7;
var PASSING_PER_DAY = 0.5;
var EXPECTED_48H = 1;
var HOURS_48 = 48;
var EPS = 1e-9;

// 分级：≤期望为达标(good)，≤合格为偏高(mid)，>合格为预警(bad)
function gradeOf(value) {
    if (value > PASSING_PER_DAY + EPS) {
        return 'bad';
    }
    if (value > EXPECTED_PER_DAY + EPS) {
        return 'mid';
    }
    return 'good';
}

function recordsBetween(start, end) {
    return datetimeArray.filter(function (d) {
        return d.isAfter(start) && !d.isAfter(end);
    });
}

function hoursAfter(time, now) {
    return Math.max(0, Math.ceil(time.diff(now, 'hours', true)));
}

// 最近 48 小时次数；超预期时，按“此后不再新增”估算回落时间
function evaluate48h(now) {
    var inWindow = recordsBetween(now.clone().subtract(HOURS_48, 'hours'), now);
    var count = inWindow.length;
    var next = null;
    if (count > EXPECTED_48H) {
        next = inWindow[count - EXPECTED_48H - 1].clone().add(HOURS_48, 'hours');
    }
    return {count: count, next: next, last: lastOf(datetimeArray)};
}

// 近 N 天日均：期望 1/7、合格 0.5 两档；超档时估算回落时间（按“此后不再新增”）
function evaluateRolling(averages, days, now) {
    var value = parseFloat(lastOf(averages));
    var prev = parseFloat(prevOf(averages));
    var inWindow = recordsBetween(now.clone().subtract(days, 'days'), now);
    var count = inWindow.length;
    var allowed = Math.floor(days * EXPECTED_PER_DAY);       // 期望上限：30 天 ≤ 4 次，90 天 ≤ 12 次
    var allowedPassing = Math.floor(days * PASSING_PER_DAY); // 合格上限：30 天 ≤ 15 次，90 天 ≤ 45 次
    var next = null;
    var nextTarget = null;
    if (count > allowedPassing) {
        next = inWindow[count - allowedPassing - 1].clone().add(days, 'days');
        nextTarget = '合格值';
    } else if (count > allowed) {
        next = inWindow[count - allowed - 1].clone().add(days, 'days');
        nextTarget = '期望值';
    }
    return {
        value: value, prev: prev, count: count,
        allowed: allowed, allowedPassing: allowedPassing,
        next: next, nextTarget: nextTarget
    };
}

function badgeOf(kind, text) {
    return '<span class="badge ' + kind + '">' + text + '</span>';
}

function nextRow(label, next, now, okText) {
    if (next) {
        return label + '：<b>' + next.format('YYYY-MM-DD HH:mm') + '</b>（' + hoursAfter(next, now) + ' 小时后）';
    }
    return label + '：<b>—</b>' + (okText ? '（' + okText + '）' : '');
}

function renderKpis() {
    var today = getTodayMont().format('YYYY-MM-DD');
    var a30 = lastOf(window.rencent30AveragesData);
    var a90 = lastOf(window.rencent90AveragesData);
    var items = [
        {label: '今日次数', value: daylyData[today] || 0, unit: '次'},
        {label: '近 30 天日均', value: a30, unit: '次/天', cls: gradeOf(parseFloat(a30))},
        {label: '近 90 天日均', value: a90, unit: '次/天', cls: gradeOf(parseFloat(a90))},
        {label: '累计记录', value: datetimeArray.length, unit: '条'},
        {label: '有记录天数', value: Object.keys(daylyData).length, unit: '天'}
    ];
    document.getElementById('kpis').innerHTML = items.map(function (it) {
        return '<div class="kpi"><div class="label">' + it.label + '</div>'
            + '<div class="value' + (it.cls ? ' ' + it.cls : '') + '">' + it.value
            + '<span class="unit">' + it.unit + '</span></div></div>';
    }).join('');
}

function renderAlerts() {
    var now = moment();
    var w48 = evaluate48h(now);
    var e30 = evaluateRolling(window.rencent30AveragesData, 30, now);
    var e90 = evaluateRolling(window.rencent90AveragesData, 90, now);
    var expectedText = EXPECTED_PER_DAY.toFixed(2);
    var passingText = PASSING_PER_DAY.toFixed(2);
    var cards = [];

    // 1. 当前（48 小时）：次数越高越不好，48 小时期望至多 1 次
    var hoursAgo = Math.max(0, Math.round(now.diff(w48.last, 'hours', true)));
    var rows48 = [
        '48 小时内次数：<b>' + w48.count + '</b> 次（期望 ≤ ' + EXPECTED_48H + ' 次）',
        '最近一次：<b>' + w48.last.format('YYYY-MM-DD HH:mm') + '</b>（' + hoursAgo + ' 小时前）',
        nextRow('预计回落至 ≤' + EXPECTED_48H + ' 次', w48.next, now, '当前符合预期')
    ];
    cards.push({
        title: '当前（48 小时）',
        rows: rows48,
        badge: w48.count <= EXPECTED_48H
            ? badgeOf('ok', '48 小时内 ' + w48.count + ' 次，符合预期')
            : badgeOf('warn', '48 小时内 ' + w48.count + ' 次，超出 ' + (w48.count - EXPECTED_48H) + ' 次')
    });

    // 2/3. 近 30 / 90 天日均：期望 1/7、合格 0.5 两档；高于合格值预警
    [{title: '近 30 天日均', e: e30, days: 30}, {title: '近 90 天日均', e: e90, days: 90}].forEach(function (item) {
        var e = item.e;
        var grade = gradeOf(e.value);
        var badge;
        if (grade === 'bad') {
            badge = badgeOf('warn', '高于合格值（' + passingText + ' 次/天）');
        } else if (grade === 'mid') {
            badge = badgeOf('mid', '合格，但高于期望（约 ' + (e.value / EXPECTED_PER_DAY).toFixed(1) + ' 倍）');
        } else {
            badge = badgeOf('ok', '不高于期望值，达标');
        }
        cards.push({
            title: item.title,
            rows: [
                '当前值：<b>' + e.value.toFixed(2) + '</b> 次/天',
                '期望值：<b>' + expectedText + '</b> 次/天（日均 1/7）',
                '合格值：<b>' + passingText + '</b> 次/天',
                '近 ' + item.days + ' 天次数：<b>' + e.count + '</b> 次（期望 ≤ ' + e.allowed + ' / 合格 ≤ ' + e.allowedPassing + ' 次）',
                nextRow('预计回落至' + (e.nextTarget || '期望值'), e.next, now, '当前符合期望值')
            ],
            badge: badge
        });
    });

    // 4/5. 近 30 / 90 天同比：上升 = 变差，下降 = 改善
    [{title: '近 30 天同比', e: e30}, {title: '近 90 天同比', e: e90}].forEach(function (item) {
        var diff = Math.round((item.e.value - item.e.prev) * 100) / 100;
        var sign = diff > 0 ? '+' : '';
        var badge;
        if (diff > 0) {
            badge = badgeOf('warn', '较上期上升，变差');
        } else if (diff < 0) {
            badge = badgeOf('ok', '较上期下降，改善');
        } else {
            badge = badgeOf('flat', '与上期持平');
        }
        cards.push({
            title: item.title,
            rows: [
                '当前值：<b>' + item.e.value.toFixed(2) + '</b> 次/天',
                '上期值：<b>' + item.e.prev.toFixed(2) + '</b> 次/天',
                '变化：<b>' + sign + diff.toFixed(2) + '</b> 次/天'
            ],
            badge: badge
        });
    });

    document.getElementById('alerts').innerHTML = cards.map(function (it) {
        return '<div class="alert"><div class="title">' + it.title + '</div>'
            + '<div class="row">' + it.rows.join('<br>') + '</div>' + it.badge + '</div>';
    }).join('');
}

// 按天统计日历图，参考 eCharts/mine/stat.html（dateEcharts.js）：heatmap 着色 + scatter 标注节假日与今天
function renderCalendar() {
    var el = document.getElementById('dailyChart');
    var cell = Math.max(8, Math.min(20, Math.floor((el.clientWidth - 70) / 53)));
    var rowHeight = cell * 7 + 56;
    var todayYear = getTodayMont().format('YYYY');
    var calendarYears = YEARS.filter(function (year) {
        return year === todayYear || getVirtualData(year).length > 0;
    });
    el.style.height = (28 + calendarYears.length * rowHeight + 70) + 'px';
    var chart = chartOf('dailyChart');
    chart.resize();

    var series = [];
    calendarYears.forEach(function (year, i) {
        series.push({type: 'heatmap', coordinateSystem: 'calendar', calendarIndex: i, data: getVirtualData(year)});
    });
    calendarYears.forEach(function (year, i) {
        var marks = createScatterSeries(i, lunarData);
        marks.label.rich.a.color = '#07c160';
        marks.label.rich.b.color = '#d8000c';
        marks.label.textBorderColor = '#ffffff';
        marks.label.textBorderWidth = 2;
        series.push(marks);
    });

    chart.setOption({
        tooltip: {
            position: 'top',
            formatter: function (p) {
                var date = p.data[0];
                if (p.seriesType === 'scatter') {
                    return date + '：' + p.data[1];
                }
                var times = dayDetails[date] || [];
                var detail = times.slice(0, 12).join(' ');
                if (times.length > 12) {
                    detail += ' …共 ' + times.length + ' 条';
                }
                return date + '<br>次数：' + p.data[1] + (detail ? '<br>明细：' + detail : '');
            }
        },
        visualMap: {
            min: 0,
            max: 4,
            calculable: true,
            orient: 'horizontal',
            left: 'center',
            bottom: 0,
            itemWidth: 12,
            itemHeight: 110,
            text: ['多', '少'],
            textStyle: {color: '#8a9099', fontSize: 11},
            inRange: {color: ['#eef4ff', '#b3d1fb', '#7fb0f7', '#3b82f6', '#1d4ed8']}
        },
        calendar: calendarYears.map(function (year, i) {
            return {
                top: 28 + i * rowHeight,
                left: 48,
                orient: 'horizontal',
                cellSize: [cell, cell],
                range: year,
                yearLabel: {show: true, margin: 24, fontSize: 12, color: '#5f666e'},
                monthLabel: {nameMap: 'cn', fontSize: 10, color: '#8a9099'},
                dayLabel: {firstDay: 1, nameMap: 'cn', fontSize: 9, color: '#8a9099'},
                itemStyle: {color: '#f5f6f8', borderWidth: 1, borderColor: '#ffffff'},
                splitLine: {show: true, lineStyle: {color: '#e6e8eb', width: 1}}
            };
        }),
        series: series
    }, true);
}

function renderMonth() {
    chartOf('monthChart').setOption({
        tooltip: {trigger: 'axis'},
        legend: {top: 0, data: ['每月数量', '近30天日均数', '近90天日均数', '日均数']},
        grid: {top: 40, left: 8, right: 16, bottom: 8, containLabel: true},
        xAxis: {type: 'category', data: Object.keys(monthlyData), axisLabel: {color: '#5f666e'}},
        yAxis: [
            {type: 'value', name: '每月数量', nameTextStyle: {color: '#8a9099'}, splitLine: {lineStyle: {color: '#eef0f2'}}},
            {type: 'value', name: '日均数', position: 'right', alignTicks: true, nameTextStyle: {color: '#8a9099'}, splitLine: {show: false}}
        ],
        series: [
            {name: '每月数量', type: 'bar', itemStyle: {color: '#3b82f6'}, data: Object.values(monthlyData)},
            {name: '近30天日均数', type: 'line', yAxisIndex: 1, showSymbol: false, itemStyle: {color: '#f59e0b'}, data: window.rencent30AveragesData},
            {name: '近90天日均数', type: 'line', yAxisIndex: 1, showSymbol: false, itemStyle: {color: '#07c160'}, data: window.rencent90AveragesData},
            {name: '日均数', type: 'line', yAxisIndex: 1, showSymbol: false, itemStyle: {color: '#8a9099'}, data: Object.values(calculateDailyAverages(monthlyData))}
        ]
    }, true);
}

function renderHour() {
    var hours = Object.keys(hourlyData).map(Number).sort(function (a, b) {
        return a - b;
    });
    chartOf('hourChart').setOption({
        tooltip: {trigger: 'axis'},
        grid: {top: 24, left: 8, right: 16, bottom: 8, containLabel: true},
        xAxis: {type: 'category', data: hours.map(function (h) {
            return h + ' 时';
        }), axisLabel: {color: '#5f666e'}},
        yAxis: {type: 'value', name: '次数', min: 0, nameTextStyle: {color: '#8a9099'}, splitLine: {lineStyle: {color: '#eef0f2'}}},
        series: [{
            name: '次数',
            type: 'bar',
            barWidth: '60%',
            itemStyle: {color: '#3b82f6'},
            data: hours.map(function (h) {
                return hourlyData[h];
            })
        }]
    }, true);
}

function renderAll() {
    document.getElementById('sub').textContent = '数据文件 ' + FILE_NAMES.length + ' 个 · 记录 '
        + datetimeArray.length + ' 条 · 期望日均 1/7 ≈ ' + EXPECTED_PER_DAY.toFixed(2)
        + ' 次/天 · 合格值 ' + PASSING_PER_DAY.toFixed(2)
        + ' 次/天 · 48 小时至多 ' + EXPECTED_48H + ' 次';
    renderKpis();
    renderAlerts();
    renderCalendar();
    renderMonth();
    renderHour();
}

function bootstrap() {
    // 旧版脚本被浏览器缓存时容易出现 DOM 不匹配，给出明确提示而不是笼统的加载失败
    var missing = ['kpis', 'alerts', 'sub', 'error', 'dailyChart', 'monthChart', 'hourChart']
        .filter(function (id) {
            return !document.getElementById(id);
        });
    if (missing.length) {
        var box = document.getElementById('error');
        if (box) {
            box.style.display = 'block';
            box.textContent = '页面脚本与页面结构不匹配（缺少 ' + missing.join('、')
                + '），多为浏览器缓存了旧版脚本，请强制刷新（Ctrl+F5）后重试。';
        }
        return;
    }
    initData(FILE_NAMES.map(function (name) {
        return DATA_BASE + name;
    })).then(function (arrays) {
        arrays.forEach(function (lines) {
            lines.forEach(function (line) {
                var date = parseDate(line);
                if (date && date.isValid()) {
                    datetimeArray.push(date);
                }
            });
        });
        datetimeArray.sort(function (a, b) {
            if (a.isAfter(b)) {
                return 1;
            }
            if (b.isAfter(a)) {
                return -1;
            }
            return 0;
        });

        aggregate();
        sortedMonthData();
        window.rencent30AveragesData = Object.values(calculateRecentAverage(monthlyData, 30));
        window.rencent90AveragesData = Object.values(calculateRecentAverage(monthlyData, 90));

        renderAll();
    }).catch(function (error) {
        var box = document.getElementById('error');
        box.style.display = 'block';
        box.textContent = '数据加载失败：' + error.message + '（本页面需要通过 http(s) 访问，直接双击打开文件无法读取数据）';
        document.getElementById('sub').textContent = '加载失败';
    });
}

window.addEventListener('resize', function () {
    Object.keys(charts).forEach(function (id) {
        charts[id].resize();
    });
    renderCalendar();
});

bootstrap();
