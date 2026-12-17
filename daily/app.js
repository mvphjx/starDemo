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

function renderKpis() {
    var today = getTodayMont().format('YYYY-MM-DD');
    var items = [
        {label: '今日次数', value: daylyData[today] || 0, unit: '次'},
        {label: '近 30 天日均', value: lastOf(window.rencent30AveragesData), unit: '次/天'},
        {label: '近 90 天日均', value: lastOf(window.rencent90AveragesData), unit: '次/天'},
        {label: '累计记录', value: datetimeArray.length, unit: '条'},
        {label: '有记录天数', value: Object.keys(daylyData).length, unit: '天'}
    ];
    document.getElementById('kpis').innerHTML = items.map(function (it) {
        return '<div class="kpi"><div class="label">' + it.label + '</div>'
            + '<div class="value">' + it.value + '<span class="unit">' + it.unit + '</span></div></div>';
    }).join('');
}

function alertItems() {
    var a30 = window.rencent30AveragesData;
    var a90 = window.rencent90AveragesData;
    return [
        {title: '当前（48 小时）', value: null, next: getNextTimeNow(), note: '最近一次记录 + 48 小时'},
        {title: '近 30 天日均', value: lastOf(a30), next: getNextTime(a30, 30), note: '按月锚定，原页面口径'},
        {title: '近 90 天日均', value: lastOf(a90), next: getNextTime(a90, 90), note: '按月锚定，原页面口径'},
        {title: '近 30 天同比', value: lastOf(a30), prev: prevOf(a30), next: getCompareNextTime(a30, 30), note: '与上一月对比'},
        {title: '近 90 天同比', value: lastOf(a90), prev: prevOf(a90), next: getCompareNextTime(a90, 90), note: '与上一月对比'}
    ];
}

function renderAlerts() {
    var now = moment();
    document.getElementById('alerts').innerHTML = alertItems().map(function (it) {
        var rows = [];
        if (it.value !== null) {
            rows.push('当前值：<b>' + it.value + '</b> 次/天');
        }
        if (it.prev !== undefined) {
            rows.push('上期值：<b>' + it.prev + '</b> 次/天');
        }
        if (it.next) {
            rows.push('预计恢复：<b>' + it.next.format('YYYY-MM-DD HH:mm') + '</b>（'
                + it.next.diff(now, 'hours') + ' 小时后）');
        } else {
            rows.push('预计恢复：<b>—</b>');
        }
        rows.push(it.note);

        var badge;
        if (it.value === null) {
            badge = it.next ? '<span class="badge ok">48 小时内有预期</span>'
                : '<span class="badge warn">已超过 48 小时无记录</span>';
        } else {
            badge = parseFloat(it.value) >= passingData
                ? '<span class="badge ok">达到及格线</span>'
                : '<span class="badge warn">低于及格线</span>';
        }
        return '<div class="alert"><div class="title">' + it.title + '</div>'
            + '<div class="row">' + rows.join('<br>') + '</div>' + badge + '</div>';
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
            itemHeight: 120,
            text: ['多', '少'],
            inRange: {color: ['#e8f8ef', '#b7ebcd', '#6fd39a', '#2fb56c', '#07a653']}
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
                itemStyle: {color: '#f7f8fa', borderWidth: 1, borderColor: '#ffffff'},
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
        + datetimeArray.length + ' 条 · 及格线 ' + passingData + ' · 优秀线 ' + targetData;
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
